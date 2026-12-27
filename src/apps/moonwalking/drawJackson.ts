import { clamp, FOOT_LEN, GROUND_Y, lerp } from './moonwalkMath';
import type { DetachedHat, JacksonPose, LegPose, Sparkle, Vec2 } from './types';

/**
 * Megrajzol egy artikulált fekete lakkcipőt (loafert),
 * ami a lábujj/talppárna körül forog, amikor a sarok felemelkedik!
 */
function drawLoafer(
  ctx: CanvasRenderingContext2D,
  leg: LegPose,
  isFront: boolean,
): void {
  ctx.save();
  ctx.translate(leg.toe.x, leg.toe.y);

  // Ha meg van emelve a sarok, a cipő orra a talajon marad, a többi része felfelé fordul
  if (leg.footAngle > 0.08) {
    ctx.fillStyle = isFront ? '#10131e' : '#090b12';
    ctx.beginPath();
    ctx.ellipse(-4, -2.6, 7.5, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Negatív szög = óramutató járásával ellentétes forgatás -> a jobb oldali sarok felfelé emelkedik!
  ctx.rotate(-leg.footAngle);

  const shoeMain = isFront ? '#141826' : '#0b0e18';
  const shoeOutline = isFront ? '#2c3552' : '#1b2136';

  // Cipő teste (balra néző orr, jobb oldalon elegáns sarok)
  ctx.fillStyle = shoeMain;
  ctx.strokeStyle = shoeOutline;
  ctx.lineWidth = 1.2;

  ctx.beginPath();
  // Orr (bal oldal)
  ctx.moveTo(-11, -1.5);
  ctx.quadraticCurveTo(-12.5, -6.5, -5, -7.8);
  // Rüszt (felmegy a bokához)
  ctx.lineTo(FOOT_LEN - 8, -11.5);
  // Sarok hátsó íve
  ctx.lineTo(FOOT_LEN + 2, -10.5);
  ctx.quadraticCurveTo(FOOT_LEN + 4.5, -5, FOOT_LEN + 3, 0);
  // Sarok talpa
  ctx.lineTo(FOOT_LEN - 5.5, 0);
  ctx.lineTo(FOOT_LEN - 6.5, -1.8);
  // Talpív és első talp
  ctx.lineTo(3, -1.4);
  ctx.lineTo(-9, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Lakkcipő csillogás a cipő orrán
  if (isFront) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-8.5, -5.2);
    ctx.quadraticCurveTo(-3, -7.2, 3, -7.6);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Megrajzol egy lábat: fekete bokanadrág, jól látható FEHÉR ZOKNI és fekete lakkcipő.
 */
function drawLeg(
  ctx: CanvasRenderingContext2D,
  leg: LegPose,
  isFront: boolean,
): void {
  const pantsColor = isFront ? '#1d2236' : '#111422';
  const pantsHighlight = isFront
    ? 'rgba(148, 163, 184, 0.25)'
    : 'rgba(148, 163, 184, 0.08)';
  const sockColor = isFront ? '#ffffff' : '#cbd5e1';

  // A bokanadrág a sípcsont 66%-áig ér, alatta jól láthatóan kivillan a legendás fehér zokni!
  const cuff: Vec2 = {
    x: lerp(leg.knee.x, leg.ankle.x, 0.66),
    y: lerp(leg.knee.y, leg.ankle.y, 0.66),
  };

  // 1. Fehér zokni (a nadrág szárától egészen a cipőbe)
  ctx.strokeStyle = sockColor;
  ctx.lineWidth = 8.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cuff.x, cuff.y);
  ctx.lineTo(leg.ankle.x, leg.ankle.y + 1);
  ctx.stroke();

  // Apró sötét árnyék a fehér zokni hátsó élén, hogy plasztikus legyen
  ctx.strokeStyle = isFront
    ? 'rgba(148, 163, 184, 0.45)'
    : 'rgba(71, 85, 105, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(cuff.x + 3.5, cuff.y);
  ctx.lineTo(leg.ankle.x + 3.5, leg.ankle.y);
  ctx.stroke();

  // 2. Fekete nadrág (comb és vádli a bokaszárig)
  ctx.strokeStyle = pantsColor;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Comb (kicsit teltebb)
  ctx.lineWidth = 14.5;
  ctx.beginPath();
  ctx.moveTo(leg.hip.x, leg.hip.y);
  ctx.lineTo(leg.knee.x, leg.knee.y);
  ctx.stroke();

  // Vádli (elegánsan szűkülő szabás)
  ctx.lineWidth = 11.5;
  ctx.beginPath();
  ctx.moveTo(leg.knee.x, leg.knee.y);
  ctx.lineTo(cuff.x, cuff.y);
  ctx.stroke();

  // Reflektor-élfény a nadrág elülső (bal) szélén
  ctx.strokeStyle = pantsHighlight;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(leg.hip.x - 5, leg.hip.y + 3);
  ctx.lineTo(leg.knee.x - 5, leg.knee.y);
  ctx.lineTo(cuff.x - 4, cuff.y);
  ctx.stroke();

  // 3. Cipő (loafer)
  drawLoafer(ctx, leg, isFront);
}

/**
 * Megrajzol egy kart a zakó ujjával, mandzsettával és kézfejjel.
 */
function drawArm(
  ctx: CanvasRenderingContext2D,
  shoulder: Vec2,
  head: Vec2,
  upperAngle: number,
  forearmOffsetAngle: number,
  isFront: boolean,
  hatHandBlend: number,
): void {
  const upperLen = 27;
  const foreLen = 25;

  // 1. Moonwalk közbeni ritmikus karlendítés pozíciója
  // A könyök mindig HÁTRAFELÉ (jobbra-lefelé) néz, az alkar pedig ELŐRE (balra) hajlik!
  const downBase = Math.PI / 2;
  const swingElbow: Vec2 = {
    x: shoulder.x + Math.cos(downBase + upperAngle) * upperLen,
    y: shoulder.y + Math.sin(downBase + upperAngle) * upperLen,
  };
  const swingHand: Vec2 = {
    x:
      swingElbow.x +
      Math.cos(downBase + upperAngle + forearmOffsetAngle) * foreLen,
    y:
      swingElbow.y +
      Math.sin(downBase + upperAngle + forearmOffsetAngle) * foreLen,
  };

  let elbow = swingElbow;
  let hand = swingHand;

  // 2. Alapállásban az elülső kéz a kalap karimáját érinti:
  // a könyök természetesen LEFELÉ és kissé HÁTRA/OLDALRA esik (nem áll ki előre az arca elé!)
  if (isFront && hatHandBlend > 0.001) {
    const hatTarget: Vec2 = {
      x: head.x - 14,
      y: head.y - 6,
    };
    const hatElbow: Vec2 = {
      x: shoulder.x - 5,
      y: shoulder.y + 10,
    };

    elbow = {
      x: lerp(swingElbow.x, hatElbow.x, hatHandBlend),
      y: lerp(swingElbow.y, hatElbow.y, hatHandBlend),
    };
    hand = {
      x: lerp(swingHand.x, hatTarget.x, hatHandBlend),
      y: lerp(swingHand.y, hatTarget.y, hatHandBlend),
    };
  }

  const sleeveColor = isFront ? '#20263b' : '#111524';
  const cuffColor = isFront ? '#e2e8f0' : '#94a3b8';

  // Zakó ujja (felkar + alkar)
  ctx.strokeStyle = sleeveColor;
  ctx.lineWidth = isFront ? 10.5 : 9.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(shoulder.x, shoulder.y);
  ctx.lineTo(elbow.x, elbow.y);
  ctx.lineTo(hand.x, hand.y);
  ctx.stroke();

  // Finom kontúrfény az elülső kar külső élén, hogy a könyök íve tisztán látszódjon a zakó előtt
  if (isFront) {
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(shoulder.x + 2, shoulder.y + 1);
    ctx.lineTo(elbow.x + 2, elbow.y + 2);
    ctx.lineTo(hand.x + 1, hand.y + 2);
    ctx.stroke();
  }

  // Finom világos ing-mandzsetta / flitteres szegély a csuklónál
  const wrist: Vec2 = {
    x: lerp(elbow.x, hand.x, 0.85),
    y: lerp(elbow.y, hand.y, 0.85),
  };
  ctx.strokeStyle = cuffColor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(wrist.x, wrist.y);
  ctx.lineTo(hand.x, hand.y);
  ctx.stroke();

  // Kézfej (bőrszínű kéz mindkét oldalon, a hátsó kissé árnyékoltabb)
  ctx.fillStyle = isFront ? '#c98f60' : '#a87449';
  ctx.beginPath();
  ctx.arc(hand.x, hand.y, isFront ? 5 : 4.5, 0, Math.PI * 2);
  ctx.fill();
}

/** Megrajzolja a csillogó fekete Billie Jean zakót és a fehér pólót */
function drawTorso(
  ctx: CanvasRenderingContext2D,
  pose: JacksonPose,
  time: number,
): void {
  const { hip, shoulder, torsoLean } = pose;

  ctx.save();
  ctx.translate(hip.x, hip.y);
  ctx.rotate(torsoLean);

  const torsoHeight = Math.hypot(shoulder.x - hip.x, shoulder.y - hip.y);

  // Fehér póló kivillanása elöl (bal oldalon, mert Jackson balra néz)
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(-12, -torsoHeight + 6);
  ctx.lineTo(-4, -torsoHeight + 6);
  ctx.lineTo(-5, 2);
  ctx.lineTo(-11, 2);
  ctx.closePath();
  ctx.fill();

  // Fekete flitteres zakó teste
  const jacketGrad = ctx.createLinearGradient(-15, -torsoHeight, 16, 4);
  jacketGrad.addColorStop(0, '#2a314d');
  jacketGrad.addColorStop(0.5, '#191e31');
  jacketGrad.addColorStop(1, '#101422');
  ctx.fillStyle = jacketGrad;

  ctx.beginPath();
  ctx.moveTo(-11, -torsoHeight + 2);
  ctx.quadraticCurveTo(0, -torsoHeight - 5, 13, -torsoHeight + 4);
  ctx.lineTo(15, 2);
  ctx.quadraticCurveTo(2, 7, -11, 4);
  ctx.lineTo(-7, -torsoHeight * 0.42);
  ctx.closePath();
  ctx.fill();

  // Zakó hajtókája (elegáns fényes sáv)
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.32)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-8, -torsoHeight + 4);
  ctx.lineTo(-5.5, -torsoHeight * 0.45);
  ctx.lineTo(-10, 3);
  ctx.stroke();

  // Ezüst övcsat / derékcsík
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(-10, 0, 12, 3);

  // Apró csillogó flitterek a zakón!
  const sequins: Vec2[] = [
    { x: -3, y: -42 },
    { x: 5, y: -38 },
    { x: 1, y: -30 },
    { x: 9, y: -27 },
    { x: -2, y: -20 },
    { x: 6, y: -15 },
    { x: 2, y: -8 },
    { x: 10, y: -6 },
  ];

  for (let i = 0; i < sequins.length; i++) {
    const s = sequins[i];
    const sparkle = Math.pow(0.5 + 0.5 * Math.sin(time * 6.5 + i * 1.9), 3);
    if (sparkle > 0.25) {
      ctx.fillStyle = `rgba(255, 255, 255, ${sparkle * 0.85})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 1.35, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

/** A legendás fekete fedóra kalap megrajzolása (a fejen és lerepülve is ezt használjuk!) */
function drawFedoraShape(ctx: CanvasRenderingContext2D): void {
  // Kalap korona
  ctx.fillStyle = '#111421';
  ctx.strokeStyle = '#2d3554';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-13, 1);
  ctx.lineTo(-10.5, -13);
  ctx.quadraticCurveTo(-4, -15.5, 1, -12.5); // Klasszikus fedóra horpadás
  ctx.quadraticCurveTo(7, -15, 11.5, -11.5);
  ctx.lineTo(14, 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Fehér / ezüst kalapszalag
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(-12.5, -4.2, 25.5, 3.6);

  // Széles, ívelt karima (elöl balra hosszabb, hátul enyhén felkunkorodik)
  ctx.fillStyle = '#0c0f1a';
  ctx.beginPath();
  ctx.moveTo(-25, 2.5);
  ctx.quadraticCurveTo(-10, -1.5, 10, 0.5);
  ctx.quadraticCurveTo(19, 0.5, 22, -3.5);
  ctx.quadraticCurveTo(18, 4.5, 8, 4.5);
  ctx.quadraticCurveTo(-10, 3, -25, 2.5);
  ctx.closePath();
  ctx.fill();

  // Finom fénycsík a kalap karimáján
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-22, 1.5);
  ctx.quadraticCurveTo(-6, -0.5, 12, 0.8);
  ctx.stroke();
}

/** Megrajzolja a fejet, a jellegzetes göndör hajat és opcionálisan a fekete fedóra kalapot */
function drawHeadAndFedora(
  ctx: CanvasRenderingContext2D,
  pose: JacksonPose,
  withHat: boolean,
): void {
  const { head, shoulder } = pose;

  // Nyak
  ctx.strokeStyle = '#b98052';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(shoulder.x - 1, shoulder.y - 2);
  ctx.lineTo(head.x + 2, head.y + 8);
  ctx.stroke();

  // Fehér gallér/pólónyakkivágás
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.ellipse(shoulder.x - 2, shoulder.y + 1, 7.5, 3.5, -0.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(head.x, head.y);

  // Hátsó göndör fekete hajtincsek a kalap alól (jobb oldalon, a tarkón)
  ctx.fillStyle = '#090b12';
  const curls: Array<[number, number, number]> = [
    [9, 0, 5.5],
    [12, 5, 5],
    [10, 10, 4.8],
    [14, 11, 4.2],
    [7, 13, 4],
    [11, 16, 3.6],
  ];
  for (const [cx, cy, r] of curls) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Arcprofil (balra nézve, finom orr- és állívvel)
  ctx.fillStyle = '#c98f60';
  ctx.beginPath();
  ctx.arc(0, 1, 11.5, 0, Math.PI * 2);
  ctx.fill();

  // Kis profil-orr (bal oldal)
  ctx.beginPath();
  ctx.moveTo(-10.5, -1);
  ctx.lineTo(-14.5, 2.5);
  ctx.lineTo(-10.5, 4.2);
  ctx.closePath();
  ctx.fill();

  // Finom reflektor-élfény az arc elülső élén
  ctx.strokeStyle = 'rgba(255, 241, 214, 0.5)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 1, 11, Math.PI * 0.65, Math.PI * 1.15);
  ctx.stroke();

  // Dús, göndör fekete hajkorona a fej tetején és oldalán (hogy kalap nélkül is igazi MJ frizurája legyen!)
  ctx.fillStyle = '#090b12';
  const topCurls: Array<[number, number, number]> = [
    [-7, -7, 4.5],
    [-2, -9.5, 5.2],
    [3.5, -9, 5.4],
    [8.5, -6, 5.2],
    [6, -2.5, 4.8],
    [10, -1, 4.6],
    [3, -4.5, 4.5],
  ];
  for (const [cx, cy, r] of topCurls) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Finom fénycsillanás a göndör fürtökön (különösen jól látszik, amikor lerepül a kalap!)
  if (!withHat) {
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
    ctx.lineWidth = 1.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-2, -9.5, 3.6, Math.PI * 1.1, Math.PI * 1.75);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(3.5, -9, 3.8, Math.PI * 1.15, Math.PI * 1.8);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(8.5, -6, 3.5, Math.PI * 1.2, Math.PI * 1.85);
    ctx.stroke();
  }

  // Karakteres kis göndör hajtincs az arc elé kanyarodva
  ctx.strokeStyle = '#0b0d15';
  ctx.lineWidth = 2.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-6, -4);
  ctx.quadraticCurveTo(-11, 3, -7, 8);
  ctx.stroke();

  // --- LEGENDÁS FEKETE FEDÓRA KALAP (előre, balra döntve!) ---
  if (withHat) {
    ctx.save();
    ctx.translate(-1, -8);
    ctx.rotate(-0.18); // Vagányan előre döntve a szeme fölé!
    drawFedoraShape(ctx);
    ctx.restore();
  }

  ctx.restore();
}

/** Lágy tükörkép a fényes koncertpadlón (ugráskor elhalványul, az árnyék pedig a támaszfelületen marad!) */
function drawFloorReflection(
  ctx: CanvasRenderingContext2D,
  pose: JacksonPose,
  isGrounded: boolean,
): void {
  const heightFade = clamp(1 - pose.jumpY / 100, 0, 1);

  if (heightFade > 0.02) {
    ctx.save();
    // Csak a padló síkja alatt látszódjon a tükörkép
    ctx.beginPath();
    ctx.rect(0, GROUND_Y, 900, 62);
    ctx.clip();

    // Függőleges tükrözés a GROUND_Y tengelyre
    ctx.translate(0, GROUND_Y * 2);
    ctx.scale(1, -0.55);
    ctx.globalAlpha = 0.2 * heightFade;

    drawLeg(ctx, pose.backLeg, false);
    drawLeg(ctx, pose.frontLeg, true);
    ctx.restore();
  }

  // Kontakt árnyékok: talajon vagy hangfal tetején a cipők alatt, levegőben a padlón!
  ctx.save();
  if (!isGrounded && pose.jumpY > 4) {
    const scale = clamp(1 - pose.jumpY / 210, 0.42, 1);
    const alpha = 0.48 * clamp(1 - pose.jumpY / 180, 0.24, 1);
    ctx.fillStyle = `rgba(2, 6, 23, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(
      pose.hip.x,
      GROUND_Y + 2,
      28 * scale,
      5.2 * scale,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  } else {
    const surfaceY = GROUND_Y - pose.jumpY;
    for (const leg of [pose.backLeg, pose.frontLeg]) {
      const centerX =
        leg.footAngle > 0.2 ? leg.toe.x + 2 : leg.toe.x + FOOT_LEN * 0.35;
      const radiusX = leg.footAngle > 0.2 ? 12 : 20;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.52)';
      ctx.beginPath();
      ctx.ellipse(centerX, surfaceY + 1.5, radiusX, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** A hátracsúszó cipő alól szálló csillogó moonwalk szikrák megrajzolása */
export function drawSparkles(
  ctx: CanvasRenderingContext2D,
  sparkles: Sparkle[],
): void {
  ctx.save();
  for (const s of sparkles) {
    const alpha = Math.max(0, 1 - s.life / s.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = s.color;

    // Apró szimmetrikus 4 ágú csillag
    const inner = s.size * 0.32;
    ctx.beginPath();
    ctx.moveTo(s.x - s.size, s.y);
    ctx.lineTo(s.x - inner, s.y - inner);
    ctx.lineTo(s.x, s.y - s.size);
    ctx.lineTo(s.x + inner, s.y - inner);
    ctx.lineTo(s.x + s.size, s.y);
    ctx.lineTo(s.x + inner, s.y + inner);
    ctx.lineTo(s.x, s.y + s.size);
    ctx.lineTo(s.x - inner, s.y + inner);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** Eleséskor a lerepülő / padlón heverő kalap megrajzolása */
function drawDetachedHat(
  ctx: CanvasRenderingContext2D,
  hat: DetachedHat,
): void {
  // Árnyék a padlón a kalap alatt
  const heightAboveGround = Math.max(0, GROUND_Y - hat.y);
  const shadowScale = clamp(1 - heightAboveGround / 180, 0.4, 1);
  ctx.save();
  ctx.fillStyle = `rgba(2, 6, 23, ${0.45 * shadowScale})`;
  ctx.beginPath();
  ctx.ellipse(hat.x, GROUND_Y + 2, 18 * shadowScale, 3.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(hat.x, hat.y);
  ctx.rotate(hat.angle);
  drawFedoraShape(ctx);
  ctx.restore();
}

/**
 * Megrajzolja a teljes Michael Jackson figurát rétegezve:
 * tükörkép -> hátsó kar -> hátsó láb -> törzs -> fej & fedóra -> elülső láb -> elülső kar
 * Belebotlásnál hátraesik a színpadra és lerepül a kalapja!
 */
export function drawJackson(
  ctx: CanvasRenderingContext2D,
  pose: JacksonPose,
  time: number,
  isGrounded = true,
  fallTime = 0,
  detachedHat: DetachedHat | null = null,
): void {
  const isFalling = fallTime > 0;

  if (isFalling) {
    const t = clamp(fallTime / 0.52, 0, 1);

    // 0..0.76: gyorsuló hátraesés a padlóra; 0.76..1.0: kis komikus visszapattanás
    let easedFall: number;
    if (t < 0.76) {
      const u = t / 0.76;
      easedFall = u * u * 1.03;
    } else {
      const u = (t - 0.76) / 0.24;
      easedFall = 1.03 - Math.sin(u * Math.PI) * 0.08 - u * 0.03;
    }

    const fallAngle = easedFall * (Math.PI * 0.47); // kb. 85 fok hátra, a hátára esik!
    const hipShiftX = easedFall * 34;
    const targetHipY = GROUND_Y - 14;
    const hipShiftY = (targetHipY - pose.hip.y) * Math.min(1, easedFall);

    // Elnyújtott árnyék a padlón a hanyatt fekvő figura alatt
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.52)';
    ctx.beginPath();
    ctx.ellipse(
      pose.hip.x + hipShiftX + 18 * Math.min(1, easedFall),
      GROUND_Y + 2,
      26 + 38 * Math.min(1, easedFall),
      5.2,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(pose.hip.x + hipShiftX, pose.hip.y + hipShiftY);
    ctx.rotate(fallAngle);
    ctx.translate(-pose.hip.x, -pose.hip.y);

    drawArm(
      ctx,
      { x: pose.shoulder.x - 2, y: pose.shoulder.y + 4 },
      pose.head,
      pose.backArmAngle,
      pose.backForearmAngle,
      false,
      0,
    );
    drawLeg(ctx, pose.backLeg, false);
    drawTorso(ctx, pose, time);
    drawHeadAndFedora(ctx, pose, !detachedHat);
    drawLeg(ctx, pose.frontLeg, true);
    drawArm(
      ctx,
      { x: pose.shoulder.x + 3, y: pose.shoulder.y + 4 },
      pose.head,
      pose.frontArmAngle,
      pose.frontForearmAngle,
      true,
      0,
    );
    ctx.restore();

    if (detachedHat) {
      drawDetachedHat(ctx, detachedHat);
    }
    return;
  }

  drawFloorReflection(ctx, pose, isGrounded);

  // Hátsó végtagok (kissé sötétebb tónussal a tökéletes mélységérzetért)
  drawArm(
    ctx,
    { x: pose.shoulder.x - 2, y: pose.shoulder.y + 4 },
    pose.head,
    pose.backArmAngle,
    pose.backForearmAngle,
    false,
    0,
  );
  drawLeg(ctx, pose.backLeg, false);

  // Felsőtest és fej + kalap
  drawTorso(ctx, pose, time);
  drawHeadAndFedora(ctx, pose, true);

  // Elülső láb (ragyogó fehér zokni!) és elülső kar
  drawLeg(ctx, pose.frontLeg, true);
  drawArm(
    ctx,
    { x: pose.shoulder.x + 3, y: pose.shoulder.y + 4 },
    pose.head,
    pose.frontArmAngle,
    pose.frontForearmAngle,
    true,
    pose.hatHandBlend,
  );
}
