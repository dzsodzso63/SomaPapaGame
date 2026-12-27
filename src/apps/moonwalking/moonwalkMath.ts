import type { JacksonPose, LegPose, Vec2 } from './types';

/**
 * Logikai játéktér-méretek és karakter-arányok.
 * Minden rajzolás ebben a koordinátarendszerben történik, így telefonon és
 * nagy monitoron is pontosan ugyanúgy aránylik minden elem.
 */
export const WORLD_WIDTH = 900;
export const WORLD_HEIGHT = 420;
export const GROUND_Y = 342;
export const JACKSON_X = 220;

/** Karakter méretei (logikai pixelben) */
export const THIGH_LEN = 40;
export const SHIN_LEN = 39;
export const FOOT_LEN = 23;
export const ANKLE_HEIGHT = 8;

/**
 * Egy fél lépés során a láb ennyit mozdul a csípőtől balra (-STRIDE_HALF)
 * és jobbra (+STRIDE_HALF). Egy teljes lépéshossz tehát 2 * STRIDE_HALF.
 */
export const STRIDE_HALF = 33;

/** Hány teljes kétlépéses moonwalk ciklus történik másodpercenként normál sebességnél */
export const CYCLES_PER_SECOND = 1.12;

/**
 * A színpad elmozdulása egy teljes moonwalk ciklus (1.0 fázis) alatt.
 *
 * Miért pont `4 * STRIDE_HALF`?
 * Mert 1 ciklus = 2 fél lépés. Mindegyik fél lépésben a lábujjhegyen álló
 * (súlyt tartó) láb a csípőhöz képest `2 * STRIDE_HALF` távolságot tesz meg
 * balra. Ha a padló pontosan ugyanennyit csúszik balra, akkor a megemelt
 * sarkú láb lábujja 100%-osan a padlóhoz tapad – pontosan úgy, mint a
 * valódi moonwalknál!
 */
export const GROUND_PER_CYCLE = 4 * STRIDE_HALF;

/** Ugrás fizikai állandói (Chrome dinó-szerű, fürge ugrásív, kényelmesen átugorja a hangfalakat) */
export const JUMP_VELOCITY = 740;
export const GRAVITY = 2150;

/** Érték beszorítása a [min, max] tartományba */
export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** Lineáris interpoláció a és b között (t: 0..1) */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Lágy S-görbe (smoothstep) 0 és 1 között */
export function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

/**
 * Kétcsontos inverz kinematika (2-bone IK) a térd pozíciójának kiszámításához.
 *
 * Mivel Michael Jackson BALRA néz (és jobbra, azaz hátrafelé moonwalkol),
 * a térde mindig BALRA (előre) hajlik!
 */
export function solveKneeIK(
  hip: Vec2,
  ankle: Vec2,
  thighLen: number,
  shinLen: number,
): Vec2 {
  const dx = ankle.x - hip.x;
  const dy = ankle.y - hip.y;
  const rawDist = Math.hypot(dx, dy);

  // Biztonsági határok, hogy a láb soha ne tudjon természetellenesen megnyúlni
  const minDist = Math.abs(thighLen - shinLen) + 2;
  const maxDist = thighLen + shinLen - 0.5;
  const dist = clamp(rawDist, minDist, maxDist);

  // Koszinusztétel a csípőnél bezárt szöghöz
  const cosAngle = clamp(
    (thighLen * thighLen + dist * dist - shinLen * shinLen) /
      (2 * thighLen * dist),
    -1,
    1,
  );
  const bendAngle = Math.acos(cosAngle);
  const baseAngle = Math.atan2(dy, dx);

  // Canvas koordinátarendszerben (lefelé = +PI/2) a `+bendAngle` mindig BALRA hajlít
  const kneeAngle = baseAngle + bendAngle;

  return {
    x: hip.x + Math.cos(kneeAngle) * thighLen,
    y: hip.y + Math.sin(kneeAngle) * thighLen,
  };
}

/**
 * Egyetlen láb geometriájának kiszámítása a lábujj vízszintes helyzete
 * és a sarokemelés (0 = lapos, 1 = magas lábujjhegy) alapján.
 */
function buildLegPose(
  hip: Vec2,
  toeX: number,
  heelLift: number,
  isSliding: boolean,
  toeY: number = GROUND_Y,
): LegPose {
  const maxPopAngle = 0.86; // kb. 49 fokos klasszikus moonwalk sarokemelés
  const footAngle = clamp(heelLift, 0, 1) * maxPopAngle;

  const toe: Vec2 = { x: toeX, y: toeY };

  // Mivel Jackson balra néz, a sarok a lábujjtól JOBBRA helyezkedik el.
  // Amikor a sarok felemelkedik (footAngle > 0), felfelé (-Y) fordul a lábujj körül.
  const cosA = Math.cos(footAngle);
  const sinA = Math.sin(footAngle);

  const heel: Vec2 = {
    x: toe.x + FOOT_LEN * cosA,
    y: toe.y - FOOT_LEN * sinA,
  };

  // A boka a sarok felett és kissé előtte található a cipő síkjára merőlegesen
  const ankle: Vec2 = {
    x: toe.x + FOOT_LEN * 0.78 * cosA - ANKLE_HEIGHT * sinA,
    y: toe.y - FOOT_LEN * 0.78 * sinA - ANKLE_HEIGHT * cosA,
  };

  const knee = solveKneeIK(hip, ankle, THIGH_LEN, SHIN_LEN);

  return {
    hip,
    knee,
    ankle,
    toe,
    heel,
    footAngle,
    isSliding,
  };
}

/**
 * Egy láb moonwalk fázisát (`phase` 0..1 között) alakítja át lábujj-pozícióvá
 * és sarokemeléssé.
 *
 * A moonwalk titka két félciklus váltakozása:
 * 1) `phase` 0.0 -> 0.5: Súlyt tartó, MEGEMELT SARKÚ láb.
 *    A lábujj egyenletesen halad jobbról balra (pont a padló sebességével!),
 *    ezért a szemünk úgy látja, hogy fixen áll a színpadon.
 * 2) `phase` 0.5 -> 1.0: LAPOS TALPÚ, CSÚSZÓ láb.
 *    Elölről (balról) simán hátracsúszik (jobbra) a padlón!
 */
function evaluateMoonwalkFoot(phase: number): {
  toeRelX: number;
  heelLift: number;
  isSliding: boolean;
} {
  const p = ((phase % 1) + 1) % 1;
  // A cipő közepét igazítjuk a csípő alá, hogy előre és hátra is szimmetrikus legyen a lépés
  const footCenterOffset = -FOOT_LEN * 0.42;

  if (p < 0.5) {
    // 1. félciklus: megemelt sarkú, padlóhoz tapadó láb (hátsóból előre)
    const u = p / 0.5;
    const toeRelX = lerp(STRIDE_HALF, -STRIDE_HALF, u) + footCenterOffset;

    // Gyors, határozott sarokemelés az elején, majd tiszta leengedés a végén
    let heelLift = 1;
    if (u < 0.12) {
      heelLift = smoothstep(u / 0.12);
    } else if (u > 0.86) {
      heelLift = 1 - smoothstep((u - 0.86) / 0.14);
    }

    return { toeRelX, heelLift, isSliding: false };
  }

  // 2. félciklus: lapos talppal hátracsúszó láb (elölről hátra)
  const u = (p - 0.5) / 0.5;
  // Enyhe selymes gyorsulás-lassulás a csúszás közepén
  const glideT = 0.35 * u + 0.65 * smoothstep(u);
  const toeRelX = lerp(-STRIDE_HALF, STRIDE_HALF, glideT) + footCenterOffset;

  return {
    toeRelX,
    heelLift: 0,
    isSliding: true,
  };
}

/**
 * Kiszámítja Michael Jackson teljes testtartását az adott pillanatban.
 * Finoman átmenetet képez az álló alapállás (`blend = 0`) és a teljes
 * moonwalk (`blend = 1`) között.
 */
export function computeJacksonPose(
  cyclePhase: number,
  time: number,
  blend: number,
  jumpY = 0,
  jumpVy = 0,
  airBlend = 0,
  landingSquash = 0,
  isGrounded = true,
  fallProgress = 0,
  leanAmount = 0,
): JacksonPose {
  const b = clamp(blend, 0, 1);
  const smoothB = smoothstep(b);
  const smoothAir = smoothstep(clamp(airBlend, 0, 1));
  const smoothFall = smoothstep(clamp(fallProgress, 0, 1));
  const smoothLean = smoothstep(clamp(leanAmount, 0, 1)) * (1 - smoothFall);
  const velNorm = clamp(jumpVy / JUMP_VELOCITY, -1, 1);

  // Alap csípőmagasság: enyhén ruganyos táncos tartás + ugrási magasság + földet érési rugózás
  const baseHipY = GROUND_Y - ANKLE_HEIGHT - 66;

  // Finom ritmikus csípő-hullámzás a két lépés ritmusára (minden félciklusban egy pici ringás)
  const stepWave = Math.sin(cyclePhase * Math.PI * 4);
  const idleBreathe = Math.sin(time * 2.8) * 1.6;
  const moonwalkBob = stepWave * 2.4 * (1 - smoothAir);
  const squashOffset = smoothstep(clamp(landingSquash, 0, 1)) * 9;

  // Smooth Criminal előredőlés: a csípő és a boka távolsága pontosan a teljes lábhossz (~79 px),
  // így mindkét lába nyújtva, egyenesen marad!
  const hip: Vec2 = {
    x: JACKSON_X - smoothLean * 56,
    y:
      baseHipY -
      jumpY +
      squashOffset +
      lerp(idleBreathe, moonwalkBob, smoothB) * (1 - smoothLean) +
      smoothLean * 22,
  };

  // --- Lábak kiszámítása (alapállás vs. moonwalk vs. ugrópóz vs. elesés) ---
  const footCenterOffset = -FOOT_LEN * 0.42;

  // Álló alapállás: menő MJ póz – elülső láb kicsit hátul megemelt sarokkal, hátsó elöl laposan
  const idleFrontToeX = JACKSON_X + 13 + footCenterOffset;
  const idleFrontHeelLift = 0.72 + Math.sin(time * 2.8) * 0.05;
  const idleBackToeX = JACKSON_X - 16 + footCenterOffset;
  const idleBackHeelLift = 0;

  // Moonwalk póz: a két láb pontosan fél ciklussal el van tolva egymástól
  const mwFront = evaluateMoonwalkFoot(cyclePhase);
  const mwBack = evaluateMoonwalkFoot(cyclePhase + 0.5);

  const groundFrontToeX = lerp(
    idleFrontToeX,
    JACKSON_X + mwFront.toeRelX,
    smoothB,
  );
  const groundFrontHeelLift = lerp(idleFrontHeelLift, mwFront.heelLift, smoothB);

  const groundBackToeX = lerp(
    idleBackToeX,
    JACKSON_X + mwBack.toeRelX,
    smoothB,
  );
  const groundBackHeelLift = lerp(idleBackHeelLift, mwBack.heelLift, smoothB);

  // Levegőben lévő ugrópóz: felhúzott térdek felfelé menet, majd nyújtás földet érés előtt!
  const tuckLift = Math.max(0, velNorm);
  const airFrontToeX = JACKSON_X - 17 + footCenterOffset;
  const airFrontToeY = GROUND_Y - jumpY - (14 + tuckLift * 14);
  const airFrontHeelLift = 0.55;

  const airBackToeX = JACKSON_X + 19 + footCenterOffset;
  const airBackToeY = GROUND_Y - jumpY - (10 + tuckLift * 10);
  const airBackHeelLift = 0.85;

  let frontToeX = lerp(groundFrontToeX, airFrontToeX, smoothAir);
  let frontToeY = lerp(GROUND_Y - jumpY, airFrontToeY, smoothAir);
  let frontHeelLift = lerp(groundFrontHeelLift, airFrontHeelLift, smoothAir);

  let backToeX = lerp(groundBackToeX, airBackToeX, smoothAir);
  let backToeY = lerp(GROUND_Y - jumpY, airBackToeY, smoothAir);
  let backHeelLift = lerp(groundBackHeelLift, airBackHeelLift, smoothAir);

  // Előrehajlás közben a lábak nem lépegetnek, hanem nyújtva, egyenesen csúsznak a padlón
  if (smoothLean > 0.001) {
    frontToeX = lerp(frontToeX, JACKSON_X + 12 + footCenterOffset, smoothLean);
    frontHeelLift = lerp(frontHeelLift, 0, smoothLean);
    backToeX = lerp(backToeX, JACKSON_X + 8 + footCenterOffset, smoothLean);
    backHeelLift = lerp(backHeelLift, 0, smoothLean);
  }

  // Elesés közben a lábak komikusan előre/felfelé lendülnek!
  if (smoothFall > 0.001) {
    frontToeX = lerp(frontToeX, JACKSON_X - 28 + footCenterOffset, smoothFall);
    frontToeY = lerp(frontToeY, GROUND_Y - jumpY - 22, smoothFall);
    frontHeelLift = lerp(frontHeelLift, 0.35, smoothFall);

    backToeX = lerp(backToeX, JACKSON_X - 10 + footCenterOffset, smoothFall);
    backToeY = lerp(backToeY, GROUND_Y - jumpY - 12, smoothFall);
    backHeelLift = lerp(backHeelLift, 0.65, smoothFall);
  }

  const frontLeg = buildLegPose(
    { x: hip.x + 2, y: hip.y },
    frontToeX,
    frontHeelLift,
    isGrounded && smoothFall < 0.01 && smoothB > 0.25 && mwFront.isSliding,
    frontToeY,
  );
  const backLeg = buildLegPose(
    { x: hip.x - 3, y: hip.y },
    backToeX,
    backHeelLift,
    isGrounded && smoothFall < 0.01 && smoothB > 0.25 && mwBack.isSliding,
    backToeY,
  );

  // --- Felsőtest és fej (jellegzetes MJ előredőlés és nyak-izoláció) ---
  const torsoLen = 52;
  const idleLean = -0.05 + Math.sin(time * 2.8) * 0.015;
  const moonwalkLean = -0.14 + Math.sin(cyclePhase * Math.PI * 2) * 0.03;
  const airLean = -0.19 - velNorm * 0.06;
  const baseTorsoLean = lerp(
    lerp(lerp(idleLean, moonwalkLean, smoothB), airLean, smoothAir),
    0.04,
    smoothFall,
  );
  // Smooth Criminal ikonikus mély egyenes előredőlés (~60° balra, egy vonalban a lábbal)
  const torsoLean = lerp(baseTorsoLean, -1.05, smoothLean);

  const shoulder: Vec2 = {
    x: hip.x + Math.sin(torsoLean) * torsoLen,
    y: hip.y - Math.cos(torsoLean) * torsoLen,
  };

  // Finom "pigeon-glide" fejelőretolás minden lépés ritmusára
  const headGlideX =
    smoothB *
    (1 - smoothAir) *
    (1 - smoothFall) *
    (-3.2 + Math.cos(cyclePhase * Math.PI * 4) * 3.2);

  const head: Vec2 = {
    x: shoulder.x - 1 + headGlideX,
    y: shoulder.y - 18,
  };

  // --- Karok lendítése (ellentétesen a lábakkal, ritmusosan) ---
  // Canvas koordinátákban a lefelé irány +PI/2; a pozitív alkar-szög előre (BALRA) hajlítja a könyököt!
  const armSwing = Math.sin(cyclePhase * Math.PI * 2);

  // Elülső kar (ugráskor egyensúlyoz, eleséskor meglepetten szétlendül)
  const frontArmAngle = lerp(
    lerp(
      lerp(-0.18, -0.14 + armSwing * 0.38, smoothB),
      -0.42 - velNorm * 0.16,
      smoothAir,
    ),
    0.85,
    smoothFall,
  );
  const frontForearmAngle = lerp(
    lerp(
      lerp(0.55, 0.82 + armSwing * 0.18, smoothB),
      0.98 + Math.max(0, velNorm) * 0.2,
      smoothAir,
    ),
    0.55,
    smoothFall,
  );

  // Hátsó kar
  const backArmAngle = lerp(
    lerp(
      lerp(-0.12, -0.14 - armSwing * 0.38, smoothB),
      0.26 + velNorm * 0.18,
      smoothAir,
    ),
    1.35,
    smoothFall,
  );
  const backForearmAngle = lerp(
    lerp(
      lerp(0.5, 0.74 - armSwing * 0.18, smoothB),
      0.88 + Math.max(0, velNorm) * 0.16,
      smoothAir,
    ),
    0.45,
    smoothFall,
  );

  // Alapállásban az elülső kezét a kalapja karimájához emeli!
  const hatHandBlend =
    (1 - smoothstep(clamp(b * 1.4, 0, 1))) * (1 - smoothAir) * (1 - smoothFall);

  return {
    hip,
    shoulder,
    head,
    torsoLean,
    headGlideX,
    frontLeg,
    backLeg,
    frontArmAngle,
    frontForearmAngle,
    backArmAngle,
    backForearmAngle,
    hatHandBlend,
    jumpY,
  };
}
