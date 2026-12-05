export const personalWidgets = [
  {
    theme: 'wellness',
    widgets: [
      {
        id: 'extra-stretch-break', title: 'Stretch Break',
        metric: ['Break timer', '02:30', 'until the next break'],
        footer: ['Last break', '10:15 AM'],
      },
      {
        id: 'extra-mindful-minutes', title: 'Mindful Minutes',
        metric: ['Minutes practiced', '18 min', 'this week'],
        chart: [[24, 42, 20, 61, 47, 72, 63], 'Daily mindfulness practice over seven days'],
      },
      {
        id: 'extra-resting-pulse', title: 'Resting Pulse',
        metric: ['Resting pulse', '62 bpm', 'morning reading'],
        chart: [[58, 64, 56, 62, 54, 60, 56], 'Resting pulse readings this week'],
      },
      {
        id: 'extra-meal-rhythm', title: 'Meal Rhythm',
        rows: [['Breakfast', '8:10 AM'], ['Lunch', '12:30 PM'], ['Dinner', '7:00 PM']],
        footer: ['Next meal', 'Lunch'],
      },
      {
        id: 'extra-care-routine', title: 'Care Routine',
        rows: [['Sunscreen', 'Done'], ['Floss', 'Tonight'], ['Refill soap', 'Tomorrow']],
        footer: ['Today', '1 of 2 done'],
      },
      {
        id: 'extra-screen-breaks', title: 'Screen Breaks',
        metric: ['Breaks taken', '3 of 5', 'breaks today'],
        progress: [60, 'Daily break goal'],
        footer: ['Next break', '2:20 PM'],
      },
      {
        id: 'extra-mood-check', title: 'Mood Check',
        note: ['Steady today', 'A quiet morning made a difference.'],
        rows: [['Energy', 'Moderate'], ['Last check-in', '9:20 AM']],
      },
      {
        id: 'extra-bedtime', title: 'Bedtime',
        metric: ['Bedtime target', '10:45 PM', 'tonight'],
        footer: ['Wind down', '10:15 PM'],
      },
      {
        id: 'extra-movement-goal', title: 'Movement Goal',
        metric: ['Active minutes', '22 min', 'of 30 minutes today'],
        progress: [73, 'Active minutes goal'],
        footer: ['Last logged', 'Lunch walk'],
      },
      {
        id: 'extra-appointments', title: 'Appointments',
        note: ['Eye exam', 'Bring your current glasses.'],
        rows: [['When', 'Thu, 4:10 PM'], ['Location', 'Oak Street']],
      },
    ],
  },
  {
    theme: 'people',
    widgets: [
      {
        id: 'extra-birthdays', title: 'Birthdays',
        rows: [['Mina', 'Jun 5'], ['Theo', 'Jun 9'], ['Avery', 'Jun 14']],
        footer: ['Next up', 'In 3 days'],
      },
      {
        id: 'extra-call-list', title: 'Call List',
        rows: [['Dad', 'Tonight'], ['Nia', 'Wednesday'], ['Izzy', 'Saturday']],
        footer: ['Last call', 'Yesterday'],
      },
      {
        id: 'extra-coffee-plans', title: 'Coffee Plans',
        note: ['Catch up with Jo', 'Grab the window table if it’s free.'],
        rows: [['When', 'Sat, 10:30'], ['Where', 'Market Café']],
      },
      {
        id: 'extra-gift-ideas', title: 'Gift Ideas',
        rows: [['Mina', 'Ceramic mug'], ['Theo', 'Field notebook'], ['Avery', 'Cinema pass']],
        footer: ['First to buy', 'Mina’s gift'],
      },
      {
        id: 'extra-shared-chores', title: 'Shared Chores',
        rows: [['Laundry', 'Jules'], ['Recycling', 'Sophie'], ['Dishwasher', 'Me']],
        progress: [33, 'Household chores completed'],
      },
      {
        id: 'extra-rsvps', title: 'RSVPs',
        metric: ['Guests confirmed', '8 of 12', 'confirmed for Saturday'],
        progress: [67, 'Guest confirmations'],
        footer: ['Still waiting', '4 guests'],
      },
      {
        id: 'extra-school-pickup', title: 'School Pickup',
        metric: ['Pickup time', '3:20 PM', 'side entrance today'],
        footer: ['Picking up', 'Jules'],
      },
      {
        id: 'extra-neighbors', title: 'Neighbors',
        note: ['Borrowed a drill', 'Return it to Priya on Sunday.'],
        rows: [['Drop-off', 'Apt. 2B'], ['When', 'After 11 AM']],
      },
      {
        id: 'extra-pet-care', title: 'Pet Care',
        rows: [['Morning walk', 'Done'], ['Evening feed', '6:30 PM'], ['Water bowl', 'Refilled']],
        footer: ['Pet', 'Pepper'],
      },
      {
        id: 'extra-family-dinner', title: 'Family Dinner',
        note: ['Friday at Dad’s', 'Bring bread and something sweet.'],
        rows: [['Time', '6:45 PM'], ['Guests', '5 people']],
      },
    ],
  },
  {
    theme: 'leisure',
    widgets: [
      {
        id: 'extra-watchlist', title: 'Watchlist',
        rows: [['Perfect Days', 'Film'], ['The Bear', 'S2 · E4'], ['Slow Horses', 'S1 · E2']],
        footer: ['Up next', 'Perfect Days'],
      },
      {
        id: 'extra-puzzle-streak', title: 'Puzzle Streak',
        metric: ['Current streak', '12 days', 'daily crossword'],
        chart: [[34, 48, 56, 66, 74, 84, 94], 'Crossword streak over the last seven days'],
      },
      {
        id: 'extra-film-roll', title: 'Film Roll',
        metric: ['Exposures used', '24 of 36', 'frames exposed'],
        progress: [67, 'Film roll used'],
        footer: ['Film', 'Color · ISO 400'],
      },
      {
        id: 'extra-book-club', title: 'Book Club',
        note: ['Orbital', 'Read through chapter four.'],
        rows: [['Meetup', 'Wed, 7:00 PM'], ['Hosted by', 'Emi']],
      },
      {
        id: 'extra-craft-project', title: 'Craft Project',
        metric: ['Rows knitted', '42 rows', 'of 60 on the scarf'],
        progress: [70, 'Scarf rows completed'],
        footer: ['Yarn', 'Sage wool'],
      },
      {
        id: 'extra-game-night', title: 'Game Night',
        rows: [['Wingspan', '45 min'], ['Codenames', '15 min'], ['Azul', '30 min']],
        footer: ['Group size', '4 players'],
      },
      {
        id: 'extra-museum-pass', title: 'Museum Pass',
        note: ['Design archive', 'Show the pass at the south entrance.'],
        rows: [['Entry', 'Sun, 11:30 AM'], ['Guests', '2 adults']],
      },
      {
        id: 'extra-practice-log', title: 'Practice Log',
        metric: ['Time practiced', '55 min', 'guitar this week'],
        chart: [[42, 60, 18, 74, 52, 39, 85], 'Guitar practice time by day'],
      },
      {
        id: 'extra-weekend-plans', title: 'Weekend Plans',
        rows: [['Flea market', 'Sat AM'], ['Matinée', 'Sat PM'], ['Pancakes', 'Sun AM']],
        footer: ['Next', 'Flea market'],
      },
      {
        id: 'extra-photo-walk', title: 'Photo Walk',
        note: ['Under the viaduct', 'Look for reflections after the rain.'],
        rows: [['Start', '5:40 PM'], ['Lens', '35 mm']],
      },
    ],
  },
  {
    theme: 'outdoors',
    widgets: [
      {
        id: 'extra-trail-plan', title: 'Trail Plan',
        metric: ['Trail distance', '4.2 mi', 'Ridge Loop'],
        chart: [[18, 25, 42, 63, 79, 64, 58, 35, 20], 'Ridge Loop elevation profile'],
      },
      {
        id: 'extra-tide-times', title: 'Tide Times',
        rows: [['Low tide', '8:14 AM'], ['High tide', '2:43 PM'], ['Low tide', '8:57 PM']],
        footer: ['Station', 'North Pier'],
      },
      {
        id: 'extra-uv-index', title: 'UV Index',
        metric: ['UV index', '5', 'moderate right now'],
        chart: [[12, 22, 39, 62, 76, 64, 41, 20], 'UV index by hour today'],
      },
      {
        id: 'extra-pollen', title: 'Pollen',
        rows: [['Grass', 'High'], ['Tree', 'Low'], ['Ragweed', 'Low']],
        footer: ['Outlook', 'Today'],
      },
      {
        id: 'extra-garden-watering', title: 'Garden Watering',
        rows: [['Basil', 'Today'], ['Tomatoes', 'Tomorrow'], ['Rosemary', 'Sunday']],
        footer: ['Last rain', 'Tuesday'],
      },
      {
        id: 'extra-bike-route', title: 'Bike Route',
        metric: ['Ride distance', '6.3 mi', 'Riverside Greenway'],
        footer: ['Ride time', '34 min'],
      },
      {
        id: 'extra-bird-log', title: 'Bird Log',
        rows: [['House finch', '3 seen'], ['Blue jay', '1 seen'], ['Mourning dove', '2 seen']],
        footer: ['Logged at', '7:35 AM'],
      },
      {
        id: 'extra-park-hours', title: 'Park Hours',
        note: ['Riverside Park', 'The west gate closes first.'],
        rows: [['Opens', '6:00 AM'], ['Closes', '9:00 PM']],
      },
      {
        id: 'extra-wind', title: 'Wind',
        metric: ['Wind speed', '12 mph', 'from the northwest'],
        chart: [[36, 45, 61, 52, 67, 81, 69, 55], 'Wind speed through the day'],
      },
      {
        id: 'extra-golden-hour', title: 'Golden Hour',
        metric: ['Start time', '7:24 PM', 'evening golden hour'],
        footer: ['Duration', '41 min'],
      },
    ],
  },
  {
    theme: 'digital',
    widgets: [
      {
        id: 'extra-battery', title: 'Battery',
        metric: ['Battery level', '68%', 'laptop charge'],
        progress: [68, 'Battery charge remaining'],
        footer: ['Estimated left', '4h 12m'],
      },
      {
        id: 'extra-storage', title: 'Storage',
        metric: ['Free storage', '82 GB', 'available of 256 GB'],
        progress: [68, 'Device storage used'],
        footer: ['Largest', 'Photos · 48 GB'],
      },
      {
        id: 'extra-wifi', title: 'Home Wi-Fi',
        metric: ['Download speed', '285 Mbps', 'last speed check'],
        footer: ['Network', 'Cedar House'],
      },
      {
        id: 'extra-screen-time', title: 'Screen Time',
        metric: ['Time on screen', '2h 18m', 'today across devices'],
        chart: [[65, 78, 42, 69, 56, 46, 58], 'Screen time over seven days'],
      },
      {
        id: 'extra-personal-inbox', title: 'Personal Inbox',
        rows: [['Personal', '4 unread'], ['Receipts', '2 unread'], ['Newsletters', '7 unread']],
        footer: ['Last checked', '11:20 AM'],
      },
      {
        id: 'extra-cloud-sync', title: 'Cloud Sync',
        metric: ['Transfer status', 'Up to date', 'all folders synced'],
        footer: ['Last sync', '11:06 AM'],
      },
      {
        id: 'extra-downloads', title: 'Downloads',
        rows: [['Lecture notes', '2.4 MB'], ['Train tickets', '680 KB'], ['Photo selects', '38 MB']],
        footer: ['Today', '3 files'],
      },
      {
        id: 'extra-software-updates', title: 'Software Updates',
        rows: [['Laptop', 'Ready'], ['Phone', 'Up to date'], ['Earbuds', 'Up to date']],
        footer: ['Next check', 'Tomorrow'],
      },
      {
        id: 'extra-privacy-check', title: 'Privacy Check',
        metric: ['Permissions reviewed', '4 of 5', 'permissions reviewed'],
        progress: [80, 'App permission review'],
        footer: ['Next', 'Location access'],
      },
      {
        id: 'extra-device-backup', title: 'Device Backup',
        note: ['Backup complete', 'Your project folder was included.'],
        rows: [['Last backup', '1:45 AM'], ['Size', '24.1 GB']],
      },
    ],
  },
];
