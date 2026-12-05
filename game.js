
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const powerText = document.getElementById("power");
const waterText = document.getElementById("water");
const timerText = document.getElementById("timer");
const scoreText = document.getElementById("score");
const levelBadge = document.getElementById("levelBadge");
const statusText = document.getElementById("status");

const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlayTitle");
const overlayText = document.getElementById("overlayText");
const startBtn = document.getElementById("startBtn");

const W = canvas.width;
const H = canvas.height;

let gameState = "menu";
let level = 1;
let power = 0;
let water = 0;
let score = 0;
let timeLeft = 90;
let elapsed = 0;
let lastTime = 0;
let rotorAngle = 0;
let selectedContact = 0;
let cycleNumber = 0;
let hitCooldown = 0;
let message = "SYSTEM READY";

let contacts = [];
let cannon = [];
let particles = [];

const contactPositions = [
    { x: 300, y: 285, name: "NORTH" },
    { x: 700, y: 285, name: "SOUTH" },
    { x: 430, y: 430, name: "WEST" },
    { x: 570, y: 430, name: "EAST" }
];

let targetPattern = [true, false, true, false];

function createContacts() {
    contacts = contactPositions.map((position, index) => ({
        ...position,
        active: false,
        index,
        submerged: false
    }));
}

function createCannons() {
    cannon = [
        { x: 100, y: 160, w: 95, h: 35, vx: 90, min: 70, max: 850 },
        { x: 800, y: 470, w: 105, h: 35, vx: -115, min: 120, max: 850 }
    ];
}

function startLevel(number) {
    level = number;
    power = 0;
    water = 0;
    timeLeft = number === 1 ? 90 : 110;
    elapsed = 0;
    rotorAngle = 0;
    selectedContact = 0;
    cycleNumber = 0;
    hitCooldown = 0;
    particles = [];

    createContacts();
    createCannons();
    updateTargetPattern();

    gameState = "playing";
    overlay.classList.add("hidden");

    levelBadge.textContent = "LEVEL " + level;
    statusText.textContent = "COMMUTATOR ACTIVE";
    lastTime = performance.now();

    updateHUD();
}

function updateTargetPattern() {
    const patterns = [
        [true, false, true, false],
        [false, true, false, true],
        [true, true, false, false],
        [false, false, true, true]
    ];

    targetPattern = [...patterns[cycleNumber % patterns.length]];
}

function flipContact(index) {
    if (gameState !== "playing") return;

    const contact = contacts[index];

    if (!contact || contact.submerged) {
        message = "CONTROL LEVER SUBMERGED!";
        statusText.textContent = message;
        return;
    }

    contact.active = !contact.active;
    selectedContact = index;

    createParticles(contact.x, contact.y, "#58efff", 8);

    message = contact.name + " CONTACT FLIPPED";
    statusText.textContent = message;
}

function updateHUD() {
    powerText.textContent = Math.floor(power) + "%";
    waterText.textContent = Math.floor(water) + "%";
    timerText.textContent = Math.max(0, Math.ceil(timeLeft));
    scoreText.textContent = score;
}

function createParticles(x, y, color, amount) {
    for (let i = 0; i < amount; i++) {
        particles.push({
            x,
            y,
            vx: (Math.random() - 0.5) * 180,
            vy: (Math.random() - 0.5) * 180,
            life: 0.7,
            color
        });
    }
}

function isCorrect() {
    return contacts.every((contact, index) =>
        contact.active === targetPattern[index]
    );
}

function update(delta) {
    if (gameState !== "playing") return;

    elapsed += delta;
    timeLeft -= delta;
    rotorAngle += delta * (level === 1 ? 1.2 : 2.2);

    hitCooldown = Math.max(0, hitCooldown - delta);

    // Target alignment changes periodically.
    const newCycle = Math.floor(elapsed / 6);

    if (newCycle !== cycleNumber) {
        cycleNumber = newCycle;
        updateTargetPattern();
        message = "ROTOR PHASE CHANGED!";
        statusText.textContent = message;
    }

    // Water rises in level 2.
    if (level === 2) {
        water = Math.min(100, (elapsed / 110) * 100);

        // Lower levers become submerged every ten seconds.
        const submerged = Math.floor(elapsed / 10) % 2 === 1;

        contacts.forEach((contact, index) => {
            contact.submerged = submerged && index >= 2;
        });
    }

    // Level 1 has no rising water.
    else {
        water = Math.min(35, elapsed * 0.15);
        contacts.forEach(contact => contact.submerged = false);
    }

    // Moving cannon ballast.
    cannon.forEach(ball => {
        if (level === 2) {
            ball.x += ball.vx * delta;

            if (ball.x < ball.min || ball.x + ball.w > ball.max) {
                ball.vx *= -1;
            }
        }
    });

    // Check collisions with the moving ballast.
    if (hitCooldown <= 0) {
        cannon.forEach(ball => {
            const playerX = 500;
            const playerY = 350;

            if (
                Math.abs(playerX - (ball.x + ball.w / 2)) < 65 &&
                Math.abs(playerY - (ball.y + ball.h / 2)) < 65
            ) {
                power = Math.max(0, power - 8);
                score = Math.max(0, score - 20);
                hitCooldown = 1.5;
                createParticles(playerX, playerY, "#ff704f", 15);
                message = "CANNON BALLAST IMPACT!";
                statusText.textContent = message;
            }
        });
    }

    // Power generation.
    if (isCorrect()) {
        power += delta * (level === 1 ? 16 : 12);
        score += Math.floor(delta * 20);
        message = "DIRECT CURRENT FLOWING";
        statusText.textContent = message;
    } else {
        power = Math.max(0, power - delta * 5);
    }

    power = Math.min(100, power);

    // Update particles.
    particles.forEach(particle => {
        particle.x += particle.vx * delta;
        particle.y += particle.vy * delta;
        particle.life -= delta;
    });

    particles = particles.filter(particle => particle.life > 0);

    updateHUD();

    if (power >= 100) {
        winLevel();
        return;
    }

    if (timeLeft <= 0) {
        loseGame("TIME EXPIRED! THE GALLEON LOST POWER.");
        return;
    }

    if (water >= 100) {
        loseGame("THE CONTROL ROOM HAS BEEN COMPLETELY FLOODED.");
    }
}

function winLevel() {
    gameState = "won";
    score += level * 500;

    if (level === 1) {
        showOverlay(
            "LEVEL 1 COMPLETE!",
            "Excellent work! You restored the commutator. Prepare for the high-pressure finale.",
            "START LEVEL 2"
        );
    } else {
        showOverlay(
            "🏆 GALLEON RESTORED!",
            "Both stages completed! The direct current is flowing and the sunken galleon is powered again. Final score: " + score,
            "PLAY AGAIN"
        );
    }

    statusText.textContent = "MISSION COMPLETED";
}

function loseGame(reason) {
    gameState = "lost";

    showOverlay(
        "MISSION FAILED",
        reason + " Your score: " + score,
        "RESTART LEVEL"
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
    const gradient = ctx.createLinearGradient(0, 0, 0, H);
    gradient.addColorStop(0, "#153d4b");
    gradient.addColorStop(0.6, "#0a2835");
    gradient.addColorStop(1, "#04151e");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);

    // Wooden ship walls.
    for (let y = 20; y < H; y += 65) {
        ctx.fillStyle = "#63442e";
        ctx.fillRect(0, y, W, 9);

        ctx.strokeStyle = "#9c7448";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, y + 9);
        ctx.lineTo(W, y + 9);
        ctx.stroke();
    }

    // Wooden deck planks.
    for (let x = 0; x < W; x += 100) {
        ctx.strokeStyle = "#795337";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, 20);
        ctx.lineTo(x, H);
        ctx.stroke();
    }

    // Ship ropes.
    ctx.strokeStyle = "#c49a61";
    ctx.lineWidth = 5;

    ctx.beginPath();
    ctx.moveTo(30, 40);
    ctx.lineTo(250, 200);
    ctx.lineTo(500, 60);
    ctx.lineTo(750, 200);
    ctx.lineTo(970, 40);
    ctx.stroke();

    // Hanging lights.
    [130, 500, 870].forEach(x => {
        ctx.fillStyle = "#f6b94b";
        ctx.beginPath();
        ctx.arc(x, 85, 12, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#f6b94b25";
        ctx.beginPath();
        ctx.arc(x, 85, 30, 0, Math.PI * 2);
        ctx.fill();
    });
}

function drawRotor() {
    const cx = 500;
    const cy = 300;

    // Outer commutator ring.
    ctx.beginPath();
    ctx.arc(cx, cy, 115, 0, Math.PI * 2);
    ctx.fillStyle = "#3b5360";
    ctx.fill();

    ctx.lineWidth = 12;
    ctx.strokeStyle = "#b78a4b";
    ctx.stroke();

    // Inner rotor.
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rotorAngle);

    for (let i = 0; i < 8; i++) {
        ctx.rotate(Math.PI / 4);

        ctx.fillStyle = i % 2 === 0 ? "#f4c46b" : "#698b9a";
        ctx.fillRect(-8, -105, 16, 105);

        ctx.fillStyle = "#d5e7e9";
        ctx.fillRect(-5, -105, 10, 24);
    }

    ctx.beginPath();
    ctx.arc(0, 0, 35, 0, Math.PI * 2);
    ctx.fillStyle = "#e3a94d";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fillStyle = "#172d37";
    ctx.fill();

    ctx.restore();

    // Rotor label.
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 15px Arial";
    ctx.textAlign = "center";
    ctx.fillText("COMMUTATOR", cx, cy + 150);
}

function drawContacts() {
    contacts.forEach((contact, index) => {
        const isSelected = selectedContact === index;
        const correct = contact.active === targetPattern[index];

        ctx.save();
        ctx.translate(contact.x, contact.y);

        // Contact base.
        ctx.fillStyle = "#344c56";
        ctx.fillRect(-32, -25, 64, 50);

        ctx.strokeStyle = isSelected ? "#6df5ff" : "#a2b7b9";
        ctx.lineWidth = isSelected ? 4 : 2;
        ctx.strokeRect(-32, -25, 64, 50);

        // Brush lever.
        ctx.save();
        ctx.rotate(contact.active ? -0.55 : 0.55);

        ctx.fillStyle = contact.active ? "#39edcb" : "#d78c42";
        ctx.fillRect(-5, -35, 10, 48);

        ctx.fillStyle = "#e6e5cc";
        ctx.fillRect(-12, -40, 24, 12);

        ctx.restore();

        // Status indicator.
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fillStyle = contact.active ? "#46ffbd" : "#ffb454";
        ctx.fill();

        // Target status.
        ctx.fillStyle = correct ? "#7bffc4" : "#ff8c74";
        ctx.font = "bold 12px Arial";
        ctx.textAlign = "center";
        ctx.fillText(
            contact.active ? "ON" : "OFF",
            0,
            48
        );

        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 13px Arial";
        ctx.fillText((index + 1) + " " + contact.name, 0, -48);

        if (isSelected) {
            ctx.strokeStyle = "#62eaff";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, 0, 45, 0, Math.PI * 2);
            ctx.stroke();
        }

        if (contact.submerged) {
            ctx.fillStyle = "#36bdeaa8";
            ctx.fillRect(-38, -43, 76, 100);

            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 11px Arial";
            ctx.fillText("UNDERWATER", 0, 4);
        }

        ctx.restore();
    });
}

function drawCannon() {
    cannon.forEach(ball => {
        // Cannon ballast body.
        ctx.fillStyle = "#34404a";
        ctx.fillRect(ball.x, ball.y, ball.w, ball.h);

        ctx.fillStyle = "#71818a";
        ctx.fillRect(ball.x + 8, ball.y + 5, ball.w - 16, 9);

        ctx.fillStyle = "#202b33";
        ctx.beginPath();
        ctx.arc(ball.x + 18, ball.y + ball.h, 12, 0, Math.PI * 2);
        ctx.arc(ball.x + ball.w - 18, ball.y + ball.h, 12, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#f0b45c";
        ctx.font = "bold 12px Arial";
        ctx.fillText("CANNON BALLAST", ball.x, ball.y - 10);
    });
}

function drawWater() {
    if (water <= 0) return;

    const waterHeight = H * (water / 100);
    const waterY = H - waterHeight;

    ctx.fillStyle = "#087db755";
    ctx.fillRect(0, waterY, W, waterHeight);

    ctx.strokeStyle = "#48d9f5";
    ctx.lineWidth = 3;

    ctx.beginPath();

    for (let x = 0; x <= W; x += 10) {
        const y = waterY + Math.sin(x * 0.025 + elapsed * 2) * 5;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }

    ctx.stroke();

    ctx.fillStyle = "#a6f5ff";
    ctx.font = "bold 14px Arial";
    ctx.fillText("WATER LEVEL", 20, waterY - 12);
}

function drawTargetBoard() {
    ctx.fillStyle = "#071a25";
    ctx.fillRect(370, 20, 260, 90);

    ctx.strokeStyle = "#49cfe1";
    ctx.lineWidth = 2;
    ctx.strokeRect(370, 20, 260, 90);

    ctx.fillStyle = "#75eaff";
    ctx.font = "bold 14px Arial";
    ctx.textAlign = "center";
    ctx.fillText("REQUIRED CONTACT PATTERN", 500, 43);

    targetPattern.forEach((target, index) => {
        const x = 410 + index * 60;

        ctx.fillStyle = target ? "#4dffc4" : "#ff9c56";
        ctx.beginPath();
        ctx.arc(x, 76, 15, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#06141d";
        ctx.font = "bold 11px Arial";
        ctx.fillText(target ? "ON" : "OFF", x, 80);
    });
}

function drawParticles() {
    particles.forEach(particle => {
        ctx.globalAlpha = Math.max(0, particle.life);
        ctx.fillStyle = particle.color;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, 4, 0, Math.PI * 2);
        ctx.fill();
    });

    ctx.globalAlpha = 1;
}

function drawInstructions() {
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
    drawTargetBoard();
    drawRotor();
    drawContacts();
    drawCannon();
    drawWater();
    drawParticles();
    drawInstructions();
}

function gameLoop(timestamp) {
    const delta = Math.min((timestamp - lastTime) / 1000, 0.05);
    lastTime = timestamp;

    update(delta);
    draw();

    requestAnimationFrame(gameLoop);
}

function restartLevel() {
    if (gameState === "playing" || gameState === "lost") {
        startLevel(level);
    }
}

startBtn.addEventListener("click", () => {
    if (gameState === "won" && level === 1) {
        startLevel(2);
    } else if (gameState === "won" && level === 2) {
        score = 0;
        startLevel(1);
    } else {
        startLevel(level);
    }
});

document.addEventListener("keydown", event => {
    if (gameState !== "playing") {
        if (event.key.toLowerCase() === "r" && gameState === "lost") {
            restartLevel();
        }
        return;
    }

    if (["1", "2", "3", "4"].includes(event.key)) {
        selectedContact = Number(event.key) - 1;
        message = "SELECTED " + contacts[selectedContact].name;
        statusText.textContent = message;
    }

    if (event.code === "Space") {
        event.preventDefault();
        flipContact(selectedContact);
    }

    if (event.key.toLowerCase() === "r") {
        restartLevel();
    }
});

canvas.addEventListener("click", event => {
    if (gameState !== "playing") return;

    const rect = canvas.getBoundingClientRect();

    const scaleX = W / rect.width;
    const scaleY = H / rect.height;

    const mouseX = (event.clientX - rect.left) * scaleX;
    const mouseY = (event.clientY - rect.top) * scaleY;

    contacts.forEach((contact, index) => {
        const distance = Math.hypot(
            mouseX - contact.x,
            mouseY - contact.y
        );

        if (distance < 48) {
            flipContact(index);
        }
    });
});

// Initial screen.
createContacts();
createCannons();
draw();

showOverlay(
    "⚓ GALLEON COMMUTATOR",
    "Flip the brush contacts to match the target pattern. Keep direct current flowing while the rotor spins. Complete both levels!",
    "START GAME"
);

gameState = "menu";
lastTime = performance.now();
requestAnimationFrame(gameLoop);
