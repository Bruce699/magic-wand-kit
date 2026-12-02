import AVFoundation
import AppKit
import Darwin
import Foundation
import Speech

func argument(_ flag: String) -> String? {
  guard let i = CommandLine.arguments.firstIndex(of: flag), i + 1 < CommandLine.arguments.count
  else { return nil }
  return CommandLine.arguments[i + 1]
}
let locale =
  CommandLine.arguments.dropFirst().first.flatMap { $0.hasPrefix("--") ? nil : $0 }
  ?? Locale.current.identifier
let recognizer = SFSpeechRecognizer(locale: Locale(identifier: locale))
let eventFile = argument("--events").flatMap { FileHandle(forWritingAtPath: $0) }
func emit(_ value: [String: Any]) {
  guard let eventFile, let data = try? JSONSerialization.data(withJSONObject: value) else { return }
  eventFile.seekToEndOfFile()
  eventFile.write(data)
  eventFile.write(Data([10]))
}
// Boost quiet input before recognition without gating or clipping audio.
final class QuietInputGain {
  var gain: Float = 1
  func process(_ buffer: AVAudioPCMBuffer) -> Float {
    guard let channels = buffer.floatChannelData, buffer.frameLength > 0 else { return 0 }
    let frames = Int(buffer.frameLength)
    let channelCount = Int(buffer.format.channelCount)
    var total: Float = 0
    var peak: Float = 0
    for channel in 0..<channelCount {
      for frame in 0..<frames {
        let sample = channels[channel][frame]
        total += sample * sample
        peak = max(peak, abs(sample))
      }
    }
    let rms = sqrt(total / Float(frames * channelCount))
    let target = min(4, max(1, 0.025 / max(rms, 0.0001)))
    gain += (target - gain) * (target < gain ? 0.6 : 0.15)
    let applied = min(gain, max(1, 0.9 / max(peak, 0.0001)))
    for channel in 0..<channelCount {
      for frame in 0..<frames { channels[channel][frame] *= applied }
    }
    // Keep the visual meter tied to the original dynamics, not the gain boost.
    return min(1, rms * 8)
  }
}

#if ENABLE_SPEECH_ANALYZER
@available(macOS 26.0, *)
final class TimedSpeechAnalyzer {
  private struct Word {
    let text: String
    let start: Double
    let end: Double
    let estimated: Bool

    var event: [String: Any] {
      ["text": text, "start": start, "end": end, "estimated": estimated]
    }
  }

  private let transcriber: SpeechTranscriber
  private let analyzer: SpeechAnalyzer
  private let format: AVAudioFormat
  private let input = AsyncStream<AnalyzerInput>.makeStream()
  private static let conversionError = NSError(domain: "MagicWandDictation", code: 1,
    userInfo: [NSLocalizedDescriptionKey: "Could not convert the microphone audio."])
  // Only the serial audio queue uses the converter.
  private var converter: AVAudioConverter?
  private var committed: [Word] = []
  private var provisional: [Word] = []

  private init(transcriber: SpeechTranscriber, analyzer: SpeechAnalyzer, format: AVAudioFormat) {
    self.transcriber = transcriber
    self.analyzer = analyzer
    self.format = format
  }

  static func supports(_ locale: Locale) async -> Bool {
    guard SpeechTranscriber.isAvailable else { return false }
    return await SpeechTranscriber.supportedLocale(equivalentTo: locale) != nil
  }

  static func prepare(locale: Locale) async throws -> TimedSpeechAnalyzer? {
    guard SpeechTranscriber.isAvailable,
      let supported = await SpeechTranscriber.supportedLocale(equivalentTo: locale)
    else { return nil }
    let transcriber = SpeechTranscriber(locale: supported, preset: .timeIndexedProgressiveTranscription)
    if let installation = try await AssetInventory.assetInstallationRequest(supporting: [transcriber]) {
      try await installation.downloadAndInstall()
    }
    guard let format = await SpeechAnalyzer.bestAvailableAudioFormat(compatibleWith: [transcriber])
    else { return nil }
    let analyzer = SpeechAnalyzer(modules: [transcriber])
    try await analyzer.prepareToAnalyze(in: format)
    return TimedSpeechAnalyzer(transcriber: transcriber, analyzer: analyzer, format: format)
  }

  func append(_ buffer: AVAudioPCMBuffer) throws {
    if buffer.format == format {
      input.continuation.yield(AnalyzerInput(buffer: buffer))
      return
    }
    if converter?.inputFormat != buffer.format {
      converter = AVAudioConverter(from: buffer.format, to: format)
      converter?.primeMethod = .none
    }
    let capacity = AVAudioFrameCount(ceil(Double(buffer.frameLength) * format.sampleRate / buffer.format.sampleRate)) + 32
    guard let converter, let output = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: capacity)
    else { throw Self.conversionError }
    var consumed = false
    var error: NSError?
    let status = converter.convert(to: output, error: &error) { _, state in
      state.pointee = consumed ? .noDataNow : .haveData
      guard !consumed else { return nil }
      consumed = true
      return buffer
    }
    if status == .error { throw error ?? Self.conversionError }
    if output.frameLength > 0 { input.continuation.yield(AnalyzerInput(buffer: output)) }
  }

  func stopInput() { input.continuation.finish() }

  @MainActor
  func transcribe(update: @escaping ([[String: Any]], Bool) -> Void) async throws {
    let results = Task { @MainActor in
      do {
        for try await result in transcriber.results {
          let words = words(in: result)
          if result.isFinal {
            provisional.removeAll { $0.start < result.range.end.seconds }
            committed.append(contentsOf: words)
          } else {
            provisional = words.filter { $0.start >= (committed.last?.end ?? 0) }
          }
          update((committed + provisional).map(\.event), result.isFinal && provisional.isEmpty)
        }
      } catch {
        stopInput()
        throw error
      }
    }
    do {
      if let lastSample = try await analyzer.analyzeSequence(input.stream) {
        try await analyzer.finalizeAndFinish(through: lastSample)
      } else {
        await analyzer.cancelAndFinishNow()
      }
      try await results.value
    } catch {
      results.cancel()
      await analyzer.cancelAndFinishNow()
      throw error
    }
  }

  private func words(in result: SpeechTranscriber.Result) -> [Word] {
    result.text.runs.flatMap { run -> [Word] in
      let text = String(result.text[run.range].characters)
      let tokens = text.split(whereSeparator: \.isWhitespace)
      let timedRange = run.audioTimeRange
      let range = timedRange ?? result.range
      let start = range.start.seconds
      let end = range.end.seconds
      guard !tokens.isEmpty, start.isFinite, end.isFinite, end >= start else { return [] }
      let step = (end - start) / Double(tokens.count)
      return tokens.enumerated().map { index, token in
        Word(text: String(token), start: start + Double(index) * step,
          end: start + Double(index + 1) * step, estimated: timedRange == nil || tokens.count > 1 || step <= 0)
      }
    }
  }
}
#endif

final class Dictation: NSObject, AVCaptureAudioDataOutputSampleBufferDelegate {
  let inputGain = QuietInputGain()
  let capture = AVCaptureSession()
  let captureQueue = DispatchQueue(label: "magic-wand.capture")
  let audioQueue = DispatchQueue(label: "magic-wand.audio")
  var microphoneName = "microphone"
  var receivedAudio = false
  var receivedSpeech = false
  var reportedError = false
  var finishing = false
  var captureObserver: NSObjectProtocol?
  let requestLock = NSLock()
  var request: SFSpeechAudioBufferRecognitionRequest?
  var task: SFSpeechRecognitionTask?
  var started = Date()
  var stopping = false
  var generation = 0
  var lastLevel = Date.distantPast
  var analyzerAppend: ((AVAudioPCMBuffer) throws -> Void)?
  var analyzerStop: (() -> Void)?
  func fail(_ message: String) {
    guard !finishing else { return }
    reportedError = true
    emit(["type": "error", "message": message])
    finish()
  }
  @MainActor
  func prepareRecognition() async -> Bool {
    var fallbackReason: String?
#if ENABLE_SPEECH_ANALYZER
    if #available(macOS 26.0, *) {
      emit(["type": "permission", "message": "Preparing on-device transcription…"])
      do {
        if let engine = try await TimedSpeechAnalyzer.prepare(locale: Locale(identifier: locale)) {
          guard !stopping, !finishing else { return false }
          analyzerAppend = engine.append
          analyzerStop = engine.stopInput
          emit(["type": "engine", "name": "apple-speech-analyzer"])
          Task { @MainActor in
            do {
              try await engine.transcribe { words, settled in
                guard !self.finishing else { return }
                self.receivedSpeech = !words.isEmpty
                emit(["type": "recognition", "snapshot": true, "task": 1,
                  "at": Date().timeIntervalSince(self.started),
                  "settled": settled, "hasTiming": true, "words": words])
              }
              self.finish()
            } catch {
              self.fail("On-device transcription stopped: \(error.localizedDescription)")
            }
          }
          return true
        }
        fallbackReason = "SpeechTranscriber is unavailable for this device or language."
      } catch {
        fallbackReason = error.localizedDescription
      }
    }
#endif
    guard !stopping, !finishing else { return false }
    guard recognizer?.supportsOnDeviceRecognition == true else {
      fail(
        "On-device dictation is unavailable for this language. Enable Dictation in macOS Keyboard settings and try again."
      )
      return false
    }
    let status = await withCheckedContinuation { continuation in
      SFSpeechRecognizer.requestAuthorization { continuation.resume(returning: $0) }
    }
    guard !stopping, !finishing else { return false }
    guard status == .authorized else {
      fail("Allow Speech Recognition for Magic Wand Dictation in macOS Privacy & Security.")
      return false
    }
    var event = ["type": "engine", "name": "apple-sfspeech"]
    event["reason"] = fallbackReason
    emit(event)
    newRequest()
    return true
  }

  func start() {
    guard !stopping, !finishing else { return }
    guard let device = AVCaptureDevice.default(for: .audio) else {
      fail("The Mac’s default microphone is unavailable.")
      return
    }
    microphoneName = device.localizedName
    do {
      let input = try AVCaptureDeviceInput(device: device)
      let output = AVCaptureAudioDataOutput()
      output.audioSettings = [
        AVFormatIDKey: kAudioFormatLinearPCM, AVSampleRateKey: 16000, AVNumberOfChannelsKey: 1,
        AVLinearPCMBitDepthKey: 32, AVLinearPCMIsFloatKey: true, AVLinearPCMIsNonInterleaved: false,
      ]
      output.setSampleBufferDelegate(self, queue: audioQueue)
      capture.beginConfiguration()
      guard capture.canAddInput(input), capture.canAddOutput(output) else {
        capture.commitConfiguration()
        fail("Unable to capture audio from " + microphoneName + ".")
        return
      }
      capture.addInput(input)
      capture.addOutput(output)
      capture.commitConfiguration()
      captureObserver = NotificationCenter.default.addObserver(
        forName: AVCaptureSession.runtimeErrorNotification, object: capture, queue: .main
      ) { note in
        let error = note.userInfo?[AVCaptureSessionErrorKey] as? NSError
        self.fail(
          "Microphone capture stopped: " + (error?.localizedDescription ?? self.microphoneName))
      }
      emit(["type": "input", "name": microphoneName])
      captureQueue.async {
        self.capture.startRunning()
        DispatchQueue.main.asyncAfter(deadline: .now() + 4) {
          if !self.receivedAudio && !self.stopping && !self.finishing {
            self.fail(
              "No audio is arriving from " + self.microphoneName
                + ". Reconnect this microphone or select another input in macOS Sound settings.")
          }
        }
      }
    } catch { fail("The microphone could not start: \(error.localizedDescription)") }
  }
  func captureOutput(
    _ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer,
    from connection: AVCaptureConnection
  ) {
    guard let description = CMSampleBufferGetFormatDescription(sampleBuffer) else { return }
    let format = AVAudioFormat(cmAudioFormatDescription: description)
    let count = CMSampleBufferGetNumSamples(sampleBuffer)
    guard count > 0,
      let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(count))
    else { return }
    buffer.frameLength = AVAudioFrameCount(count)
    guard
      CMSampleBufferCopyPCMDataIntoAudioBufferList(
        sampleBuffer, at: 0, frameCount: Int32(count), into: buffer.mutableAudioBufferList) == noErr
    else { return }
    let level = inputGain.process(buffer)
    let firstSample = Date().addingTimeInterval(-Double(count) / format.sampleRate)
    DispatchQueue.main.async {
      guard !self.finishing else { return }
      if !self.receivedAudio {
        self.receivedAudio = true
        self.started = firstSample
        if !self.stopping {
          emit(["type": "ready", "startedAt": self.started.timeIntervalSince1970 * 1000])
        }
      }
      if Date().timeIntervalSince(self.lastLevel) > 0.08 {
        self.lastLevel = Date()
        emit(["type": "level", "value": level])
      }
    }
    if let analyzerAppend {
      do { try analyzerAppend(buffer) }
      catch { DispatchQueue.main.async { self.fail(error.localizedDescription) } }
    } else {
      requestLock.lock()
      request?.append(buffer)
      requestLock.unlock()
    }
  }
  func newRequest() {
    generation += 1
    let current = generation
    let base = current == 1 ? 0 : Date().timeIntervalSince(started)
    let next = SFSpeechAudioBufferRecognitionRequest()
    next.taskHint = .dictation
    next.shouldReportPartialResults = true
    next.requiresOnDeviceRecognition = true
    next.addsPunctuation = true
    requestLock.lock()
    request = next
    requestLock.unlock()
    task = recognizer?.recognitionTask(with: next) { result, error in
      DispatchQueue.main.async {
        guard current == self.generation, !self.finishing else { return }
        if let result {
          if !result.bestTranscription.formattedString.trimmingCharacters(
            in: .whitespacesAndNewlines
          ).isEmpty {
            self.receivedSpeech = true
          }
          let words: [[String: Any]] = result.bestTranscription.segments.map {
            [
              "text": $0.substring, "start": base + $0.timestamp,
              "end": base + $0.timestamp + $0.duration,
            ]
          }
          emit([
            "type": "recognition", "task": current, "at": Date().timeIntervalSince(self.started),
            "settled": result.isFinal || result.speechRecognitionMetadata != nil,
            "hasTiming": result.bestTranscription.segments.contains { $0.duration > 0 },
            "words": words,
          ])
          if result.isFinal {
            if self.stopping { self.finish() } else { self.newRequest() }
            return
          }
        }
        if let error {
          if self.stopping {
            self.finish()
          } else {
            self.fail("Dictation stopped: \(error.localizedDescription)")
          }
        }
      }
    }
  }
  func stop() {
    guard !stopping, !finishing else { return }
    stopping = true
    if request == nil && analyzerStop == nil {
      finish()
      return
    }
    captureQueue.async {
      if self.capture.isRunning { self.capture.stopRunning() }
      // Drain captured buffers before asking Speech for the final result.
      self.audioQueue.async {
        if let analyzerStop = self.analyzerStop {
          analyzerStop()
        } else {
          self.requestLock.lock()
          self.request?.endAudio()
          self.requestLock.unlock()
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 8) { self.finish() }
      }
    }
  }
  func finish() {
    guard !finishing else { return }
    finishing = true
    if !receivedSpeech && !reportedError {
      let message =
        receivedAudio
        ? "Audio was captured from " + microphoneName
          + ", but no speech could be transcribed. Check that this is the microphone you are speaking into."
        : "No audio was received from " + microphoneName
          + ". Reconnect it or choose another input in macOS Sound settings."
      emit(["type": "error", "code": receivedAudio ? "no_speech" : "no_audio", "message": message])
    }
    captureQueue.async {
      if self.capture.isRunning { self.capture.stopRunning() }
      DispatchQueue.main.async {
        emit(["type": "done"])
        exit(0)
      }
    }
  }

}
func run() {
  if CommandLine.arguments.contains("--check") {
    Task { @MainActor in
#if ENABLE_SPEECH_ANALYZER
      if #available(macOS 26.0, *), await TimedSpeechAnalyzer.supports(Locale(identifier: locale)) {
        print("apple-speech-analyzer")
        exit(0)
      }
#endif
      let available = recognizer?.supportsOnDeviceRecognition == true
      print(available ? "apple-sfspeech" : "unavailable")
      exit(available ? 0 : 1)
    }
    RunLoop.main.run()
    return
  }
  guard eventFile != nil,
    let control = argument("--control"),
    let parent = argument("--parent").flatMap(Int32.init),
    parent > 1
  else {
    exit(2)
  }
  let dictation = Dictation()
  _ = Timer.scheduledTimer(withTimeInterval: 0.1, repeats: true) { _ in
    if kill(parent, 0) != 0 { exit(0) }
    guard let command = try? String(contentsOfFile: control, encoding: .utf8) else { return }
    if command == "cancel" { exit(0) }
    if command == "stop" { dictation.stop() }
  }
  _ = NSApplication.shared
  NSApplication.shared.setActivationPolicy(.accessory)
  emit(["type": "boot", "pid": ProcessInfo.processInfo.processIdentifier])
  Task { @MainActor in
    emit(["type": "permission", "message": "Waiting for microphone access…"])
    guard await AVCaptureDevice.requestAccess(for: .audio) else {
      dictation.fail("Allow Microphone access for Magic Wand Dictation in macOS Privacy & Security.")
      return
    }
    if await dictation.prepareRecognition() { dictation.start() }
  }
  NSApplication.shared.run()
}
run()
