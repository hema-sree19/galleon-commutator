
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const $ = id => document.getElementById(id);

const powerText = $("power");
const waterText = $("water");
const timerText = $("timer");
const scoreText = $("score");
const levelBadge = $("levelBadge");
const statusText = $("status");
const overlay = $("overlay");
const overlayTitle = $("overlayTitle");
const overlayText = $("overlayText");
const startBtn = $("startBtn");

const W = canvas.width;
const H = canvas.height;

let state = "menu";
let level = 1;
let power = 0;
let water = 0;
let score = 0;
let timeLeft = 120;
let elapsed = 0;
let rotorAngle = 0;
let selected = 0;
let patternTimer = 0;
let hazardTimer = 0;
let message = "SYSTEM READY";
let particles = [];
let bubbles = [];
let contacts = [];
let cannons = [];

const positions = [
    { x: 300, y: 285, name: "NORTH" },
    { x: 700, y: 285, name: "SOUTH" },
    { x: 430, y: 430, name: "WEST" },
    { x: 570, y: 430, name: "EAST" }
];

const patterns = [
    [true, false, true, false],
    [false, true, true, false],
    [true, true, false, false],
    [false, false, true, true],
    [true, false, false, true],
    [false, true, false, true]
];

let target = [...patterns[0]];

const settings = {
    1: { time: 150, speed: 0.7, gain: 23, change: 0, water: 0 },
    2: { time: 165, speed: 1.05, gain: 20, change: 35, water: 0.18 },
    3: { time: 180, speed: 1.45, gain: 18, change: 25, water: 0.28 }
};

function createContacts() {
    contacts = positions.map((p, i) => ({
        ...p,
        active: false,
        index: i,
        submerged: false
    }));
}

function createEffects() {
    bubbles = Array.from({ length: 35 }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        r: 2 + Math.random() * 5,
        speed: 10 + Math.random() * 25
    }));

    cannons = [
        { x: 90, y: 160, w: 95, h: 35, vx: 65 },
        { x: 800, y: 465, w: 105, h: 35, vx: -80 }
    ];
}

function startLevel(n) {
    level = n;
    power = 0;
    water = 0;
    elapsed = 0;
    timeLeft = settings[n].time;
    rotorAngle = 0;
    selected = 0;
    patternTimer = 0;
    hazardTimer = 0;
    particles = [];

    createContacts();
    createEffects();

    target = [...patterns[n - 1]];

    state = "playing";
    overlay.classList.add("hidden");

    levelBadge.textContent = "LEVEL " + level;
    message = "RESTORE THE COMMUTATOR!";
    statusText.textContent = message;

    updateHUD();
}

function updateHUD() {
    powerText.textContent = Math.floor(power) + "%";
    waterText.textContent = Math.floor(water) + "%";
    timerText.textContent = Math.ceil(timeLeft);
    scoreText.textContent = Math.floor(score);
}

function flipContact(index) {
    if (state !== "playing") return;

    const c = contacts[index];
    if (!c) return;

    c.active = !c.active;
    selected = index;

    burst(c.x, c.y, c.active ? "#42ffd0" : "#ffad58", 12);

    message = c.name + " CONTACT " + (c.active ? "ON" : "OFF");
    statusText.textContent = message;
}

function correctCount() {
    return contacts.filter((c, i) => c.active === target[i]).length;
}

function isPerfect() {
    return correctCount() === 4;
}

function burst(x, y, color, amount) {
    for (let i = 0; i < amount; i++) {
        particles.push({
            x, y,
            vx: (Math.random() - 0.5) * 200,
            vy: (Math.random() - 0.5) * 200,
            life: 0.8,
            color
        });
    }
}

function changePattern() {
    let next;

    do {
        next = Math.floor(Math.random() * patterns.length);
    } while (patterns[next].every((v, i) => v === target[i]));

    target = [...patterns[next]];
    message = "WARNING! ROTOR PATTERN CHANGED";
    statusText.textContent = message;

    burst(500, 300, "#65eaff", 25);
}

function update(dt) {
    if (state !== "playing") return;

    const config = settings[level];

    elapsed += dt;
    timeLeft -= dt;
    rotorAngle += dt * config.speed;

    // Water challenge
    if (level >= 2) {
        water = Math.min(65, elapsed * config.water);
    }

    // Pattern changes in higher levels
    if (config.change > 0) {
        patternTimer += dt;

        if (patternTimer >= config.change) {
            patternTimer = 0;
            changePattern();
        }
    }

    // Moving obstacles in Level 2 and Level 3
    if (level >= 2) {
        cannons.forEach(ball => {
            ball.x += ball.vx * dt;

            if (ball.x < 50 || ball.x + ball.w > 950) {
                ball.vx *= -1;
            }
        });
    }

    // Level 3 hazard: occasional energy disturbance
    if (level === 3) {
        hazardTimer += dt;

        if (hazardTimer >= 18) {
            hazardTimer = 0;
            power = Math.max(0, power - 5);
            message = "ENERGY DISTURBANCE! REALIGN CONTACTS";
            statusText.textContent = message;
            burst(500, 300, "#ff765e", 18);
        }
    }

    const count = correctCount();

    if (count === 4) {
        power += dt * config.gain;
        score += dt * 30;
        message = "PERFECT ALIGNMENT! POWER FLOWING";
        statusText.textContent = message;
    } else if (count === 3) {
        power += dt * 5;
        score += dt * 8;
        message = "GOOD ALIGNMENT - ONE CONTACT LEFT";
        statusText.textContent = message;
    } else {
        power = Math.max(0, power - dt * 3);
    }

    power = Math.min(100, power);

    // Bubble movement
    bubbles.forEach(b => {
        b.y -= b.speed * dt;
        if (b.y < -10) {
            b.y = H + 10;
            b.x = Math.random() * W;
        }
    });

    // Particle movement
    particles.forEach(p => {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
    });

    particles = particles.filter(p => p.life > 0);

    updateHUD();

    if (power >= 100) {
        winLevel();
        return;
    }

    if (timeLeft <= 0) {
        loseLevel("TIME EXPIRED! THE SHIP NEEDS MORE POWER.");
    }
}

function winLevel() {
    state = "won";
    score += level * 500;

    if (level === 1) {
        showOverlay(
            "⚓ LEVEL 1 COMPLETE!",
            "Engine awakened! Your next challenge is the rising tides.",
            "GO TO LEVEL 2"
        );
    } else if (level === 2) {
        showOverlay(
            "🌊 LEVEL 2 COMPLETE!",
            "You survived the rising water. Prepare for the final restoration!",
            "GO TO LEVEL 3"
        );
    } else {
        showOverlay(
            "🏆 GALLEON RESTORED!",
            "All three levels completed! The ancient ship is powered again. Final Score: " + Math.floor(score),
            "PLAY AGAIN"
        );
    }

    statusText.textContent = "MISSION COMPLETED";
    updateHUD();
}

function loseLevel(reason) {
    state = "lost";

    showOverlay(
        "MISSION FAILED",
        reason + " Score: " + Math.floor(score),
        "RETRY LEVEL"
    );

    statusText.textContent = "SYSTEM FAILURE";
}

function showOverlay(title, text, buttonText) {
    overlayTitle.textContent = title;
    overlayText.textContent = text;
    startBtn.textContent = buttonText;
    overlay.classList.remove("hidden");
}

function drawBackground() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#17485a");
    g.addColorStop(0.55, "#0b2938");
    g.addColorStop(1, "#03121c");

    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // Wooden deck
    for (let y = 20; y < H; y += 65) {
        ctx.fillStyle = "#63442e";
        ctx.fillRect(0, y, W, 9);
        ctx.strokeStyle = "#a77b4c";
        ctx.lineWidth = 2;
        ctx.strokeRect(0, y, W, 9);
    }

    for (let x = 0; x < W; x += 100) {
        ctx.strokeStyle = "#9a7048";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, 20);
        ctx.lineTo(x, H);
        ctx.stroke();
    }

    // Decorative ropes
    ctx.strokeStyle = "#c49a61";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(30, 40);
    ctx.lineTo(250, 200);
    ctx.lineTo(500, 60);
    ctx.lineTo(750, 200);
    ctx.lineTo(970, 40);
    ctx.stroke();

    // Lights
    [130, 500, 870].forEach(x => {
        ctx.shadowBlur = 25;
        ctx.shadowColor = "#ffbf54";
        ctx.fillStyle = "#ffd16b";
        ctx.beginPath();
        ctx.arc(x, 85, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
    });

    // Level 3 atmosphere
    if (level === 3) {
        ctx.fillStyle = "#8d5aff18";
        ctx.fillRect(0, 0, W, H);
    }
}

function drawBubbles() {
    bubbles.forEach(b => {
        ctx.strokeStyle = "#8beaff65";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.stroke();
    });
}

function drawRotor() {
    const cx = 500;
    const cy = 300;

    ctx.save();

    ctx.shadowBlur = 25;
    ctx.shadowColor = "#32dfff";

    ctx.beginPath();
    ctx.arc(cx, cy, 120, 0, Math.PI * 2);
    ctx.fillStyle = "#334e5b";
    ctx.fill();

    ctx.lineWidth = 12;
    ctx.strokeStyle = "#d6a451";
    ctx.stroke();

    ctx.shadowBlur = 0;

    ctx.translate(cx, cy);
    ctx.rotate(rotorAngle);

    for (let i = 0; i < 8; i++) {
        ctx.rotate(Math.PI / 4);

        ctx.fillStyle = i % 2 === 0 ? "#ffd16b" : "#66c7d9";
        ctx.fillRect(-9, -110, 18, 110);

        ctx.fillStyle = "#e6f7ff";
        ctx.fillRect(-5, -110, 10, 25);
    }

    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.fillStyle = "#e6aa4d";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fillStyle = "#142d3a";
    ctx.fill();

    ctx.restore();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 16px Arial";
    ctx.textAlign = "center";
    ctx.fillText("COMMUTATOR CORE", cx, cy + 155);
}

function drawContacts() {
    contacts.forEach((c, i) => {
        const correct = c.active === target[i];

        ctx.save();
        ctx.translate(c.x, c.y);

        ctx.shadowBlur = selected === i ? 20 : 0;
        ctx.shadowColor = "#51edff";

        ctx.fillStyle = "#344c56";
        ctx.fillRect(-34, -27, 68, 54);

        ctx.strokeStyle = selected === i ? "#65efff" : "#a2b7b9";
        ctx.lineWidth = selected === i ? 4 : 2;
        ctx.strokeRect(-34, -27, 68, 54);

        ctx.shadowBlur = 0;

        ctx.rotate(c.active ? -0.55 : 0.55);
        ctx.fillStyle = c.active ? "#39edcb" : "#d78c42";
        ctx.fillRect(-5, -37, 10, 50);

        ctx.fillStyle = "#e6e5cc";
        ctx.fillRect(-12, -42, 24, 12);

        ctx.rotate(c.active ? 0.55 : -0.55);

        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.fillStyle = correct ? "#46ffbd" : "#ff9c64";
        ctx.fill();

        ctx.fillStyle = "#fff";
        ctx.font = "bold 13px Arial";
        ctx.textAlign = "center";
        ctx.fillText((i + 1) + " " + c.name, 0, -51);

        ctx.fillStyle = correct ? "#7bffc4" : "#ff8c74";
        ctx.fillText(c.active ? "ON" : "OFF", 0, 50);

        if (selected === i) {
            ctx.strokeStyle = "#62eaff";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, 0, 47, 0, Math.PI * 2);
            ctx.stroke();
        }

        ctx.restore();
    });
}

function drawTargetBoard() {
    ctx.fillStyle = "#071a25";
    ctx.fillRect(365, 18, 270, 95);

    ctx.strokeStyle = "#49cfe1";
    ctx.lineWidth = 2;
    ctx.strokeRect(365, 18, 270, 95);

    ctx.fillStyle = "#75eaff";
    ctx.font = "bold 14px Arial";
    ctx.textAlign = "center";
    ctx.fillText("TARGET CONTACT PATTERN", 500, 42);

    target.forEach((on, i) => {
        const x = 410 + i * 60;

        ctx.shadowBlur = 12;
        ctx.shadowColor = on ? "#4dffc4" : "#ff9c56";

        ctx.fillStyle = on ? "#4dffc4" : "#ff9c56";
        ctx.beginPath();
        ctx.arc(x, 77, 16, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;

        ctx.fillStyle = "#06141d";
        ctx.font = "bold 11px Arial";
        ctx.fillText(on ? "ON" : "OFF", x, 81);
    });
}

function drawCannon() {
    if (level < 2) return;

    cannons.forEach(b => {
        ctx.fillStyle = "#34404a";
        ctx.fillRect(b.x, b.y, b.w, b.h);

        ctx.fillStyle = "#71818a";
        ctx.fillRect(b.x + 8, b.y + 5, b.w - 16, 9);

        ctx.fillStyle = "#202b33";
        ctx.beginPath();
        ctx.arc(b.x + 18, b.y + b.h, 12, 0, Math.PI * 2);
        ctx.arc(b.x + b.w - 18, b.y + b.h, 12, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#f0b45c";
        ctx.font = "bold 12px Arial";
        ctx.textAlign = "left";
        ctx.fillText("MOVING BALLAST", b.x, b.y - 10);
    });
}

function drawWater() {
    if (water <= 0) return;

    const height = H * water / 100;
    const y = H - height;

    ctx.fillStyle = "#087db755";
    ctx.fillRect(0, y, W, height);

    ctx.strokeStyle = "#48d9f5";
    ctx.lineWidth = 3;
    ctx.beginPath();

    for (let x = 0; x <= W; x += 10) {
        const wave = y + Math.sin(x * 0.025 + elapsed * 2) * 5;
        if (x === 0) ctx.moveTo(x, wave);
        else ctx.lineTo(x, wave);
    }

    ctx.stroke();
}

function drawParticles() {
    particles.forEach(p => {
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
        ctx.fill();
    });

    ctx.globalAlpha = 1;
}

function drawHUD() {
    ctx.fillStyle = "#061722dd";
    ctx.fillRect(15, 510, 970, 70);

    ctx.fillStyle = "#78eaff";
    ctx.font = "bold 15px Arial";
    ctx.textAlign = "left";
    ctx.fillText("SELECT: 1 2 3 4", 35, 537);
    ctx.fillText("FLIP: SPACE", 260, 537);
    ctx.fillText("MOUSE: CLICK CONTACT", 470, 537);
    ctx.fillText("RESTART: R", 750, 537);

    ctx.fillStyle = "#c1dce4";
    ctx.font = "13px Arial";
    ctx.fillText(message, 35, 561);
}

function draw() {
    drawBackground();
    drawBubbles();
    drawTargetBoard();
    drawRotor();
    drawContacts();
    drawCannon();
    drawWater();
    drawParticles();
    drawHUD();
}

function loop(timestamp) {
    if (!loop.last) loop.last = timestamp;

    const dt = Math.min((timestamp - loop.last) / 1000, 0.05);
    loop.last = timestamp;

    update(dt);
    draw();

    requestAnimationFrame(loop);
}

function restartLevel() {
    if (state === "playing" || state === "lost") {
        startLevel(level);
    }
}

startBtn.addEventListener("click", () => {
    if (state === "won" && level < 3) {
        startLevel(level + 1);
    } else if (state === "won" && level === 3) {
        score = 0;
        startLevel(1);
    } else {
        startLevel(level);
    }
});

document.addEventListener("keydown", event => {
    if (state !== "playing") {
        if (event.key.toLowerCase() === "r" && state === "lost") {
            restartLevel();
        }
        return;
    }

    if (["1", "2", "3", "4"].includes(event.key)) {
        selected = Number(event.key) - 1;
        message = "SELECTED " + contacts[selected].name;
        statusText.textContent = message;
    }

    if (event.code === "Space") {
        event.preventDefault();
        flipContact(selected);
    }

    if (event.key.toLowerCase() === "r") {
        restartLevel();
    }
});

canvas.addEventListener("click", event => {
    if (state !== "playing") return;

    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * W / rect.width;
    const y = (event.clientY - rect.top) * H / rect.height;

    contacts.forEach((c, i) => {
        if (Math.hypot(x - c.x, y - c.y) < 50) {
            flipContact(i);
        }
    });
});

// Initial setup
createContacts();
createEffects();
draw();

showOverlay(
    "⚓ GALLEON COMMUTATOR",
    "Restore the ancient ship's power! Match the contact pattern, manage the rising water and complete all three challenging levels.",
    "START ADVENTURE"
);

state = "menu";
requestAnimationFrame(loop);
