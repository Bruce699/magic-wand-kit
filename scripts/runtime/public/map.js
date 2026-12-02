export function drawMap(canvas) {
  const c = canvas.getContext('2d');
  canvas.width = 1100;
  canvas.height = 368;
  c.scale(2, 2);

  const path = (points) => {
    c.beginPath();
    points.forEach(([x, y], index) => index ? c.lineTo(x, y) : c.moveTo(x, y));
  };
  const polygon = (points, fill, outline) => {
    path(points);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    if (outline) {
      c.strokeStyle = outline;
      c.lineWidth = 1;
      c.stroke();
    }
  };
  const street = (points, color, width) => {
    path(points);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.lineCap = 'round';
    c.stroke();
  };

  c.fillStyle = '#1b373f';
  c.fillRect(0, 0, 550, 184);
  const boroughs = [
    { edge:[[-10,-8],[406,-8],[361,5],[330,20],[314,24],[299,37],[282,43],[263,58],[244,57],[235,69],[215,79],[206,93],[187,98],[176,109],[165,108],[159,122],[146,130],[135,124],[123,108],[110,91],[90,84],[78,73],[65,69],[58,55],[31,49],[21,39],[-10,34]], angle:-.42, x:22, y:22 },
    { edge:[[558,-8],[514,-8],[493,8],[468,19],[446,22],[436,34],[416,39],[409,55],[393,58],[381,69],[365,71],[354,87],[338,93],[319,97],[306,111],[290,115],[279,129],[260,130],[244,143],[222,142],[211,150],[215,164],[201,172],[192,183],[187,196],[558,196]], angle:.27, x:300, y:115 },
    { edge:[[-10,97],[17,98],[26,110],[43,111],[49,125],[67,125],[75,146],[91,146],[109,167],[114,192],[-10,192]], angle:-.67, x:10, y:138 },
  ];

  for (const {edge, angle, x, y} of boroughs) {
    c.save();
    polygon(edge, '#273530', '#516258');
    c.clip();
    c.translate(x, y);
    c.rotate(angle);
    for (let row = -12; row < 12; row++) {
      for (let col = -26; col < 38; col++) {
        const hash = Math.abs((row * 1597334677 ^ col * 3812015801) | 0);
        c.fillStyle = hash % 7 === 0 ? '#384a37' : ['#2d3d35','#2c3934','#314038','#293832'][hash % 4];
        const offset = Math.sin(row) * 3;
        c.fillRect(col * 15 + offset, row * 8, 13, 6);
        if (hash % 6 === 1) c.fillRect(col * 15 + 3 + offset, row * 8, 4, 6);
      }
    }
    for (let i = -22; i < 36; i++) {
      street([[i*15,-260],[i*15-2,-42],[i*15+4,30],[i*15+1,103],[i*15+19,280]], i % 5 === 0 ? '#667061' : '#48584e', i % 5 === 0 ? 1 : .52);
    }
    for (let i = -27; i < 27; i++) {
      street([[-450,i*8],[10,i*8],[103,i*8+4],[415,i*8+1]], i % 7 === 0 ? '#667061' : '#4a584b', i % 7 === 0 ? 1.15 : .5);
    }
    street([[-300,113],[-93,45],[62,-3],[144,-30],[305,-41],[525,-71]], '#888470', 1.5);
    c.restore();
  }

  polygon([[366,143],[389,134],[404,139],[409,153],[386,162],[373,158]], '#3c503d', '#596a4f');
  polygon([[236,17],[251,12],[260,20],[244,28]], '#3c513d');
  polygon([[87,127],[103,123],[109,133],[98,141],[86,139]], '#35463a', '#5d6e5d');

  const bridges = [
    [[195,85],[218,100],[247,124],[270,133],[308,143],[379,153],[461,145],[550,172]],
    [[234,70],[261,88],[286,106],[302,117],[340,132],[366,165],[393,184]],
    [[308,32],[336,44],[364,65],[383,76],[419,100],[469,105],[550,92]],
  ];
  for (const bridge of bridges) {
    street(bridge, '#26342e', 4.2);
    street(bridge, '#95927a', 1.35);
  }

  c.textAlign = 'center';
  for (const [label, x, y, color, size] of [
    ['LOWER MANHATTAN',132,55,'#a2b0a0',8], ['EAST VILLAGE',245,27,'#9aab9b',7],
    ['EAST RIVER',179,138,'#79a1aa',7], ['DUMBO',267,149,'#adb6a9',7],
    ['BROOKLYN',421,158,'#c4d2c1',9], ['WILLIAMSBURG',456,58,'#a5b4a6',8],
    ['CLINTON HILL',499,132,'#91a194',7], ['NAVY YARD',337,109,'#9aad9c',6],
  ]) {
    c.font = `600 ${size}px system-ui`;
    c.fillStyle = color;
    c.fillText(label, x, y);
  }

  const pin = (radius, color) => {
    c.beginPath();
    c.arc(402, 116, radius, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
  };
  pin(14, '#a6e4b134');
  pin(7, '#193a2d');
  pin(5, '#a8edbb');
}
