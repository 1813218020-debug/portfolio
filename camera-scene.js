const TAU = 2 * Math.PI;

function smooth(value, start, end) {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

const vertexSource = `
  attribute vec3 position;
  attribute vec3 normal;
  attribute vec2 uv;
  uniform vec3 angles;
  uniform vec3 stretch;
  uniform vec3 offset;
  uniform vec2 anchor;
  uniform vec2 framing;
  varying vec3 worldNormal;
  varying vec3 surface;
  varying vec2 textureUV;

  vec3 rotate(vec3 point, vec3 angle) {
    vec2 yaw = vec2(cos(angle.y), sin(angle.y));
    vec2 pitch = vec2(cos(angle.x), sin(angle.x));
    vec2 roll = vec2(cos(angle.z), sin(angle.z));
    point = vec3(yaw.x * point.x + yaw.y * point.z, point.y, -yaw.y * point.x + yaw.x * point.z);
    point = vec3(point.x, pitch.x * point.y - pitch.y * point.z, pitch.y * point.y + pitch.x * point.z);
    return vec3(roll.x * point.x - roll.y * point.y, roll.y * point.x + roll.x * point.y, point.z);
  }

  void main() {
    vec3 point = rotate(position * stretch + offset, angles);
    worldNormal = rotate(normal / stretch, angles);
    surface = position;
    textureUV = uv;
    float perspective = 1.0 - point.z * .085;
    gl_Position = vec4(point.xy * framing + anchor * perspective, -point.z * .18, perspective);
  }
`;

const fragmentSource = `
  precision mediump float;
  varying vec3 worldNormal;
  varying vec3 surface;
  varying vec2 textureUV;
  uniform sampler2D paperStock;
  uniform sampler2D crumpledPaper;
  uniform float paperOpen;
  uniform vec3 tint;
  uniform float finish;
  uniform float opacity;

  void main() {
    vec3 normal = normalize(worldNormal);
    if (!gl_FrontFacing) normal = -normal;
    vec3 key = normalize(vec3(-.46, .60, .78));
    vec3 fill = normalize(vec3(.65, -.3, .76));
    vec3 look = vec3(0.0, 0.0, 1.0);
    float light = .31 + .58 * max(0.0, dot(normal, key)) + .18 * max(0.0, dot(normal, fill));
    float grain = fract(sin(dot(surface.xy + surface.z * .37, vec2(147.31, 311.89))) * 487.17);
    float keySpec = max(0.0, dot(normal, normalize(key + look)));
    float fillSpec = max(0.0, dot(normal, normalize(fill + look)));
    vec3 color = tint * light * (.95 + .09 * grain);
    if (finish > 1.5 && finish < 2.5) {
      float edge = pow(1.0 - abs(normal.z), 2.5);
      color = tint + vec3(.32, .52, .81) * pow(keySpec, 15.0) * .51
        + vec3(.59, .34, .16) * pow(fillSpec, 30.0) * .26 + edge * .08;
    } else if (finish > 2.5) {
      vec3 unprinted = texture2D(paperStock, textureUV * vec2(.072, .78) + vec2(.011, .09)).rgb;
      vec3 drawing = texture2D(paperStock, textureUV).rgb;
      float exposed = gl_FrontFacing ? smoothstep(.38, .84, paperOpen) : 0.0;
      vec4 creased = texture2D(crumpledPaper, vec2(.5 + .76 * surface.x, .5 - .76 * surface.y));
      float crumple = (1.0 - smoothstep(.08, .67, paperOpen)) * smoothstep(.28, .84, creased.a);
      vec3 stock = mix(unprinted, creased.rgb, .85 * crumple);
      vec3 printed = mix(stock, drawing, exposed);
      float value = dot(printed, vec3(.2126, .7152, .0722));
      vec3 neutral = value * vec3(.98, 1.005, 1.055);
      color = mix(printed, neutral, .88) * (.55 + .49 * light);
    } else {
      color += (pow(keySpec, 12.0) * .32 + pow(fillSpec, 24.0) * .17) *
        mix(vec3(.94, .92, .87), vec3(.72, .82, 1.0), finish) * (.14 + finish * .86);
      float rimLight = pow(max(0.0, dot(normal, normalize(vec3(.9,.26,-.2)))), 2.0);
      color += rimLight * vec3(.16, .23, .36) * finish;
    }
    gl_FragColor = vec4(color, opacity);
  }
`;

function compile(gl, kind, source) {
  const shader = gl.createShader(kind);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader));
  }
  return shader;
}

const finish = {
  metal: [[.245, .302, .374], .96],
  rim: [[.47, .53, .625], .94],
  anodized: [[.064, .083, .112], .68],
  leather: [[.074, .085, .105], 0.12],
  socket: [[.027, .035, .051], .48],
  board: [[.069, .139, .163], .34],
  chip: [[.039, .045, .047], .19],
  copper: [[.78, .337, .12], .66],
  glass: [[.016, .029, .052], 2],
  paper: [[1, 1, 1], 3],
};

function vertex(mesh, point, normal, uv = [0, 0]) {
  mesh.push(...point, ...normal, ...uv);
}

function quad(mesh, points, normals, uv = [[0, 0], [0, 0], [0, 0], [0, 0]]) {
  for (const index of [0, 1, 2, 0, 2, 3]) {
    vertex(mesh, points[index], normals[index], uv[index]);
  }
}

function roundedContour(width, height, radius, inset, cx, cy, z) {
  const halfWidth = width / 2 - inset;
  const halfHeight = height / 2 - inset;
  const corner = Math.max(.008, radius - inset);
  const contour = [];
  for (let index = 0; index < 4; index += 1) {
    const mx = index === 0 || index === 3 ? halfWidth - corner : -halfWidth + corner;
    const my = index < 2 ? halfHeight - corner : -halfHeight + corner;
    for (let step = 0; step <= 6; step += 1) {
      const a = (index + step / 6) * Math.PI / 2;
      contour.push([cx + mx + Math.cos(a) * corner, cy + my + Math.sin(a) * corner, z]);
    }
  }
  return contour;
}

function roundedBox(mesh, cx, cy, cz, width, height, depth, radius) {
  const bevel = Math.min(.065, depth * .30, radius * .52);
  const levels = [
    [bevel, cz - depth / 2], [0, cz - depth / 2 + bevel],
    [0, cz + depth / 2 - bevel], [bevel, cz + depth / 2],
  ];
  const contours = levels.map(([inset, z]) => roundedContour(width, height, radius, inset, cx, cy, z));
  for (let i = 0; i < contours[0].length; i += 1) {
    const j = (i + 1) % contours[0].length;
    for (let k = 0; k < 3; k += 1) {
      const [a, b, c, d] = [contours[k][i], contours[k][j], contours[k + 1][j], contours[k + 1][i]];
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const length = Math.hypot(dx, dy) || 1;
      const n = [dy / length, -dx / length, k === 0 ? -.65 : k === 2 ? .65 : 0];
      quad(mesh, [a, b, c, d], [n, n, n, n]);
    }
    for (const [index, sign] of [[0, -1], [3, 1]]) {
      const n = [0, 0, sign];
      vertex(mesh, [cx, cy, levels[index][1]], n);
      vertex(mesh, contours[index][sign > 0 ? i : j], n);
      vertex(mesh, contours[index][sign > 0 ? j : i], n);
    }
  }
}

function turnedProfile(mesh, profile, center = [0, 0, 0], topAxis = false, sides = 72) {
  function translate(r, angle, z) {
    const x = r * Math.cos(angle), y = r * Math.sin(angle);
    return topAxis ? [center[0] + x, center[1] + z, center[2] - y] :
      [center[0] + x, center[1] + y, center[2] + z];
  }

  for (let i = 1; i < profile.length; i += 1) {
    const [ra, za] = profile[i - 1], [rb, zb] = profile[i];
    for (let step = 0; step < sides; step += 1) {
      const a = step * TAU / sides, b = (step + 1) * TAU / sides;
      const points = [translate(ra, a, za), translate(ra, b, za), translate(rb, b, zb), translate(rb, a, zb)];
      const normals = [a, b, b, a].map(angle => {
        const nx = Math.cos(angle) * (zb - za), ny = Math.sin(angle) * (zb - za);
        return topAxis ? [nx, ra - rb, -ny] : [nx, ny, ra - rb];
      });
      quad(mesh, points, normals);
    }
  }
}

function cameraMeshes() {
  const meshes = [];
  function part(group, material, build) {
    const data = [];
    build(data);
    meshes.push({ group, material, data });
  }

  part('chassis', 'anodized', mesh => roundedBox(mesh, -.073, .02, -.32, 3.98, 2.0, .67, .20));
  part('chassis', 'rim', mesh => roundedBox(mesh, -.073, .02, .022, 3.92, 1.98, .12, .17));
  part('board', 'board', mesh => roundedBox(mesh, -.073, .018, .09, 3.73, 1.78, .05, .12));
  part('board', 'chip', mesh => {
    for (const [x, y, width, height] of [
      [-1.24, .37, .41, .36], [-1.19, -.47, .33, .30],
      [1.23, .28, .38, .36], [1.26, -.45, .38, .29],
      [-.81, .66, .25, .15], [.76, -.66, .22, .21],
    ]) roundedBox(mesh, x, y, .143, width, height, .045, .025);
  });
  part('board', 'copper', mesh => {
    for (let index = 0; index < 28; index += 1) {
      const x = -1.66 + index % 7 * .125;
      const y = -.76 + Math.floor(index / 7) * .48;
      roundedBox(mesh, x, y, .131, .063, .038, .022, .012);
      roundedBox(mesh, -x - .1, y, .131, .063, .038, .022, .012);
    }
    roundedBox(mesh, 1.14, .64, .126, .92, .085, .021, .015);
    roundedBox(mesh, -1.11, -.66, .126, .85, .075, .021, .015);
  });
  part('grip', 'leather', mesh => roundedBox(mesh, -1.45, -.05, .16, 1.18, 1.70, .16, .16));
  part('case', 'metal', mesh => {
    roundedBox(mesh, .61, 0, .127, 2.54, 1.80, .12, .16);
    roundedBox(mesh, -.071, -.906, .082, 3.94, .18, .23, .083);
    roundedBox(mesh, -.071, .864, .087, 3.94, .32, .24, .12);
  });
  part('case', 'socket', mesh => {
    roundedBox(mesh, 1.48, .710, .208, .40, .30, .039, .048);
  });
  part('case', 'anodized', mesh => {
    const hatch = [];
    roundedBox(hatch, 0, -.14, 0, .34, 1.08, .033, .066);
    for (let i = 0; i < hatch.length; i += 8) {
      const [x,y,z,nx,ny,nz,u,v] = hatch.slice(i, i + 8);
      vertex(mesh, [1.924 + z, y, -.27 - x], [nz, ny, -nx], [u,v]);
    }
  });
  part('case', 'glass', mesh => roundedBox(mesh, 1.48, .71, .228, .29, .20, .025, .038));
  part('case', 'rim', mesh => {
    roundedBox(mesh, 1.025, .71, .21, .325, .126, .035, .036);
    turnedProfile(mesh, [[.174,0],[.197,.024],[.197,.063],[.169,.087],[.001,.087]],
      [.23, 1.01, -.11], true, 48);
  });
  part('case', 'copper', mesh => {
    turnedProfile(mesh, [[.145,0],[.154,.012],[.154,.046],[.138,.067],[.001,.067]],
      [-.69, 1.01, -.11], true, 48);
  });
  part('lens', 'anodized', mesh => turnedProfile(mesh, [
    [.83, -.021], [.913, .025], [.913, .413], [.883, .467], [.82, .481],
    [.79, .465], [.75, .40], [.67, .336], [.53, .28], [.39, .27],
  ]));
  part('lens', 'metal', mesh => {
    turnedProfile(mesh, [[.914,.02],[.926,.033],[.926,.063],[.911,.075]]);
    turnedProfile(mesh, [[.883,.423],[.905,.438],[.905,.471],[.875,.484],[.826,.484]]);
    for (const [radius, z] of [[.754,.427],[.683,.376],[.613,.34],[.548,.316]]) {
      turnedProfile(mesh, [[radius+.011,z-.008],[radius+.011,z],[radius,z+.004]]);
    }
  });
  part('lens', 'socket', mesh => {
    for (let i = 0; i < 72; i += 1) {
      const a = i * TAU / 72, b = a + .022;
      const at = (angle, r, z) => [Math.cos(angle)*r, Math.sin(angle)*r, z];
      const n = [Math.cos(a), Math.sin(a), 0];
      quad(mesh, [at(a,.92,.086), at(b,.92,.086), at(b,.92,.395), at(a,.92,.395)], [n,n,n,n]);
    }
  });
  part('lens', 'glass', mesh => turnedProfile(mesh, [
    [.535,.302],[.481,.325],[.4,.352],[.30,.37],[.205,.388],[.10,.4],[.001,.404],
  ]));
  part('lens', 'copper', mesh => roundedBox(mesh, 0, .865, .486, .028, .052, .015, .011));

  return meshes;
}

const paperColumns = 34;
const paperRows = 27;

function paperPoint(u, v, open, tuck) {
  const x = (u - .556) * 4.50, y = (.544 - v) * 3.14;
  const dx = 2 * u - 1, dy = 1 - 2 * v;
  const radius = Math.max(Math.abs(dx), Math.abs(dy));
  const direction = Math.atan2(dy, dx);
  const crease = (distance, sharpness) => Math.exp(-Math.abs(distance) * sharpness);
  const ridge = .075 * crease(u + .64 * v - .53 + .04 * Math.sin(v * 12), 20);
  const flap = .083 * crease(v - .38 * u - .48 + .03 * Math.sin(u * 16), 26);
  const dent = -.081 * crease(1.12 * u - v - .10 + .047 * Math.sin(v * 9), 16);
  const texture = .022 * Math.sin(u * 25 + 2.3 * Math.sin(v * 14))
    * Math.cos(v * 30 - u * 7);
  const theta = radius * (2.98 + .10 * Math.sin(2 * direction + .4)
    + .088 * Math.cos(3 * direction - .85 + .55 * radius));
  const loosen = .039 * Math.sin(5 * direction + 1.9) * Math.sin(theta) ** 2;
  const ballSize = .585 + .054 * Math.cos(direction + .65)
    + .031 * Math.sin(3 * direction + theta * 2) + ridge + flap + dent + texture + loosen;
  const edge = Math.pow(radius, 4);
  const curve = (ridge + flap + dent + 1.38 * texture) * (1 - .92 * open);
  const foldedX = mix(x, Math.max(-1.91, Math.min(1.77, x * .93)), tuck);
  const foldedY = mix(y, Math.max(-.91, Math.min(.99, y * .84)), tuck);
  return [
    mix(Math.sin(theta) * Math.cos(direction) * ballSize + .075 * (v - .4), foldedX, open),
    mix(Math.sin(theta) * Math.sin(direction) * ballSize * .88 - .054 * (u - .54), foldedY, open),
    mix(-Math.cos(theta) * ballSize, curve + Math.sin(tuck * Math.PI) * edge * .28 - tuck * (.12 + edge * .48), open),
  ];
}

function paperMesh(open, tuck) {
  const points = [];
  for (let row = 0; row <= paperRows; row += 1) {
    for (let col = 0; col <= paperColumns; col += 1) {
      points.push(paperPoint(col / paperColumns, row / paperRows, open, tuck));
    }
  }
  const data = [];
  const stride = paperColumns + 1;
  const normal = (col, row) => {
    const left = points[row * stride + Math.max(0, col - 1)];
    const right = points[row * stride + Math.min(paperColumns, col + 1)];
    const top = points[Math.max(0, row - 1) * stride + col];
    const bottom = points[Math.min(paperRows, row + 1) * stride + col];
    const a = right.map((x, i) => x - left[i]);
    const b = top.map((x, i) => x - bottom[i]);
    return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  };
  const normals = points.map((_, i) => normal(i % stride, Math.floor(i / stride)));
  for (let row = 0; row < paperRows; row += 1) {
    for (let col = 0; col < paperColumns; col += 1) {
      const i = row * stride + col;
      const indices = [i, i + stride, i + stride + 1, i + 1];
      const u = col / paperColumns, v = row / paperRows;
      const r = (col + 1) / paperColumns, b = (row + 1) / paperRows;
      quad(data, indices.map(index => points[index]), indices.map(index => normals[index]),
        [[u,v],[u,b],[r,b],[r,v]]);
    }
  }
  return new Float32Array(data);
}

const route = [
  [0, -.08, .72], [.62, .15, .741], [1.04, .28, .836],
  [1.27, .343, .790], [1.75, .45, .818], [2.28, .54, .821],
  [2.93, .595, .821], [3.53, .65, .678], [4.78, .756, .526], [6, .756, .526],
];

function positionOnRoute(time) {
  for (let i = 1; i < route.length; i += 1) {
    const [end, toX, toY] = route[i];
    if (time > end) continue;
    const [start, fromX, fromY] = route[i - 1];
    const t = (time - start) / (end - start);
    const vertical = i < 3 ? t : smooth(time, start, end);
    const horizontal = i === route.length - 2 ? 1 - (1 - t) ** 2 : t;
    return [mix(fromX, toX, horizontal), mix(fromY, toY, vertical)];
  }
  return [route.at(-1)[1], route.at(-1)[2]];
}

function buffer(gl, data) {
  const result = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, result);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  return result;
}

function bindTexture(gl, unit, image) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
}

export async function prepareCameraScene(canvas) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false });
  if (!gl) return null;
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, vertexSource));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragmentSource));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const uniforms = Object.fromEntries(
    ['angles','stretch','offset','anchor','framing','tint','finish','opacity','paperStock','crumpledPaper','paperOpen']
      .map(name => [name, gl.getUniformLocation(program, name)]));
  const attributes = ['position','normal','uv'].map(name => gl.getAttribLocation(program, name));
  for (const attribute of attributes) gl.enableVertexAttribArray(attribute);

  const diagram = new Image();
  diagram.src = './media/judgment-camera-diagram.webp';
  const crumpled = new Image();
  crumpled.src = './media/judgment-paper-ball.webp';
  await Promise.all([diagram.decode(), crumpled.decode()]);
  const paperTexture = document.createElement('canvas');
  paperTexture.width = 1024;
  paperTexture.height = 720;
  paperTexture.getContext('2d').drawImage(diagram, 722, 161, 876, 611, 0, 0, 1024, 720);
  bindTexture(gl, 0, paperTexture);
  bindTexture(gl, 1, crumpled);
  gl.uniform1i(uniforms.paperStock, 0);
  gl.uniform1i(uniforms.crumpledPaper, 1);

  const meshes = cameraMeshes().map(mesh => ({
    group: mesh.group, material: mesh.material,
    buffer: buffer(gl, mesh.data), count: mesh.data.length / 8,
  }));
  const sheet = gl.createBuffer();
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  function draw(mesh, opacity = 1, stretch = [1,1,1], offset = [0,0,0]) {
    const [tint, metal] = finish[mesh.material];
    gl.uniform3fv(uniforms.tint, tint);
    gl.uniform1f(uniforms.finish, metal);
    gl.uniform1f(uniforms.opacity, opacity);
    gl.uniform3fv(uniforms.stretch, stretch);
    gl.uniform3fv(uniforms.offset, offset);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
    gl.vertexAttribPointer(attributes[0], 3, gl.FLOAT, false, 32, 0);
    gl.vertexAttribPointer(attributes[1], 3, gl.FLOAT, false, 32, 12);
    gl.vertexAttribPointer(attributes[2], 2, gl.FLOAT, false, 32, 24);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
  }

  return function render(time) {
    const rect = canvas.getBoundingClientRect();
    const resolution = Math.min(window.devicePixelRatio || 1, 1.5, 1600 / rect.width);
    const width = Math.max(1, Math.round(rect.width * resolution));
    const height = Math.max(1, Math.round(rect.height * resolution));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const [x,y] = positionOnRoute(time);
    const open = smooth(time, 1.02, 2.10);
    const folded = smooth(time, 2.67, 3.53);
    const turn = smooth(time, 3.82, 4.97);
    const tumble = smooth(time, 0, 1.24);
    const tumbleTilt = 1 - smooth(time, .96, 1.57);
    const roll = -TAU * tumble - .14 * Math.sin(Math.PI * open);
    const scale = mix(.133, .175, smooth(time, 3.15, 4.70));
    gl.uniform2f(uniforms.anchor, 2*x - 1, 1 - 2*y);
    gl.uniform2f(uniforms.framing, scale, scale * width / height);
    gl.uniform3f(uniforms.angles,
      .15 * turn + .45 * Math.sin(1.8 + 5 * tumble) * tumbleTilt,
      -.704 * turn + .56 * Math.cos(1.15 + 4.6 * tumble) * tumbleTilt,
      roll);
    gl.uniform1f(uniforms.paperOpen, open);

    const lens = smooth(time, 2.24, 3.25);
    const build = smooth(time, 2.77, 3.44);
    const caseClose = smooth(time, 3.34, 4.18);
    const gripClose = smooth(time, 3.24, 4.05);
    for (const mesh of meshes) {
      if (mesh.group === 'lens' && lens > 0) {
        draw(mesh, smooth(time, 2.24, 2.5), [1,1,.022 + lens * 1.48], [0,0,.016 + build * .105]);
      } else if (['chassis','board'].includes(mesh.group) && build > 0) {
        draw(mesh, build, [1,1,.12 + .88 * build], [0,0,-.12 + build * .12]);
      } else if (mesh.group === 'case' && caseClose > 0) {
        draw(mesh, caseClose, [1,1,1], [(1-caseClose)*.53, .16*(1-caseClose), -.12*(1-caseClose)]);
      } else if (mesh.group === 'grip' && gripClose > 0) {
        draw(mesh, gripClose, [1,1,1], [-.49*(1-gripClose),0,-.12*(1-gripClose)]);
      }
    }
    if (time < 3.65) {
      const data = paperMesh(open, folded);
      gl.bindBuffer(gl.ARRAY_BUFFER, sheet);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      draw({ buffer: sheet, count: data.length / 8, material:'paper' }, 1 - smooth(time, 3.30, 3.65));
    }
    return { x, y, open, folded, turn };
  };
}
