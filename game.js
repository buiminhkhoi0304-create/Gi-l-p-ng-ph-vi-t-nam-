// Game Variables
let canvas = document.getElementById('renderCanvas');
let engine = new BABYLON.Engine(canvas, true);
let scene, camera, light;
let player, gameRunning = false, gameOver = false;
let distance = 0, score = 0, speed = 20, maxSpeed = 100, policeStars = 0;
let currentLane = 1; // 0-3
let roadSegments = [];
let vehicles = [];
let personalBest = localStorage.getItem('personalBest') ? parseInt(localStorage.getItem('personalBest')) : 0;

const MAPS = [
    { name: '🏙 Thành phố', color: new BABYLON.Color3(0.6, 0.6, 0.7), difficulty: 3 },
    { name: '🌾 Đồng quê', color: new BABYLON.Color3(0.8, 0.8, 0.5), difficulty: 2 },
    { name: '🌲 Rừng', color: new BABYLON.Color3(0.4, 0.6, 0.3), difficulty: 4 },
    { name: '🏖 Ven biển', color: new BABYLON.Color3(0.7, 0.8, 0.9), difficulty: 3 },
    { name: '🏫 Đường trường', color: new BABYLON.Color3(0.9, 0.8, 0.6), difficulty: 5 },
    { name: '🏔 Đèo núi', color: new BABYLON.Color3(0.6, 0.6, 0.7), difficulty: 4 },
    { name: '🛣 Cao tốc', color: new BABYLON.Color3(0.5, 0.5, 0.5), difficulty: 3 }
];

const VEHICLES = [
    { name: '🛵 Honda Wave', speed: 25, color: new BABYLON.Color3(0.8, 0.2, 0.2) },
    { name: '🛵 Yamaha Exciter', speed: 28, color: new BABYLON.Color3(0.2, 0.2, 0.8) },
    { name: '🚗 Toyota Vios', speed: 22, color: new BABYLON.Color3(0.8, 0.8, 0.2) },
    { name: '🚗 Hyundai Accent', speed: 24, color: new BABYLON.Color3(0.2, 0.8, 0.2) },
    { name: '🚚 Ford Ranger', speed: 20, color: new BABYLON.Color3(0.8, 0.5, 0.2) },
    { name: '🚓 Xe Cảnh Sát', speed: 30, color: new BABYLON.Color3(0.0, 0.0, 0.0) },
    { name: '🚛 Container', speed: 18, color: new BABYLON.Color3(0.5, 0.5, 0.5) }
];

function initGame() {
    scene = new BABYLON.Scene(engine);
    scene.collisionsEnabled = true;
    scene.gravity = new BABYLON.Vector3(0, -9.81, 0);

    // Camera
    camera = new BABYLON.UniversalCamera('camera1', new BABYLON.Vector3(0, 8, -15));
    camera.attachControl(canvas, true);
    camera.inertia = 0.7;
    camera.angularSensibility = 1000;

    // Lights
    light = new BABYLON.HemisphericLight('light', new BABYLON.Vector3(0, 1, 0), scene);
    light.intensity = 0.9;
    light.specular = new BABYLON.Color3(0.2, 0.2, 0.2);

    let directionalLight = new BABYLON.PointLight('directionalLight', new BABYLON.Vector3(20, 20, 20), scene);
    directionalLight.intensity = 0.7;

    // Skybox
    let skybox = BABYLON.MeshBuilder.CreateBox('skyBox', { size: 1000 }, scene);
    let skyboxMaterial = new BABYLON.StandardMaterial('skyBoxMaterial', scene);
    skyboxMaterial.backFaceCulling = false;
    skyboxMaterial.emissiveColor = new BABYLON.Color3(0.6, 0.8, 0.9);
    skybox.material = skyboxMaterial;

    // Create Player
    player = BABYLON.MeshBuilder.CreateBox('player', { width: 1.5, height: 1, depth: 3 }, scene);
    player.position = new BABYLON.Vector3(0, 0.5, 0);
    player.material = new BABYLON.StandardMaterial('playerMat', scene);
    player.material.emissiveColor = new BABYLON.Color3(1, 0, 0);
    player.checkCollisions = true;

    // Road
    createRoad();

    // Input
    window.addEventListener('keydown', (e) => {
        if (!gameRunning) return;
        if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') changeLane(-1);
        if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') changeLane(1);
    });

    // Touch controls
    let touchStartX = 0;
    canvas.addEventListener('touchstart', (e) => {
        touchStartX = e.touches[0].clientX;
    });
    canvas.addEventListener('touchmove', (e) => {
        if (!gameRunning) return;
        let touchEndX = e.touches[0].clientX;
        let diff = touchEndX - touchStartX;
        if (diff < -50) { changeLane(-1); touchStartX = touchEndX; }
        if (diff > 50) { changeLane(1); touchStartX = touchEndX; }
    });

    engine.runRenderLoop(() => {
        scene.render();
        if (gameRunning) {
            updateGame();
        }
    });

    window.addEventListener('resize', () => {
        engine.resize();
    });
}

function createRoad() {
    let roadMat = new BABYLON.StandardMaterial('roadMat', scene);
    roadMat.emissiveColor = new BABYLON.Color3(0.3, 0.3, 0.3);

    let startZ = 0;
    for (let i = 0; i < 100; i++) {
        let road = BABYLON.MeshBuilder.CreateBox(`road${i}`, { width: 8, height: 0.1, depth: 20 }, scene);
        road.position = new BABYLON.Vector3(0, -0.5, startZ);
        road.material = roadMat;
        roadSegments.push(road);
        startZ -= 20;
    }
}

function changeLane(direction) {
    let newLane = currentLane + direction;
    if (newLane >= 0 && newLane <= 3) {
        currentLane = newLane;
    }
}

function updateGame() {
    // Update position
    speed += 0.01;
    if (speed > maxSpeed) speed = maxSpeed;

    let targetX = (currentLane - 1.5) * 2;
    player.position.x += (targetX - player.position.x) * 0.1;
    player.position.z += speed * 0.001;

    distance += speed * 0.001;
    score = Math.floor(distance * 10);

    // Spawn vehicles
    if (Math.random() < 0.005) {
        spawnVehicle();
    }

    // Spawn obstacles
    if (Math.random() < 0.003) {
        spawnObstacle();
    }

    // Check police
    if (speed > 70) {
        if (policeStars === 0) {
            policeStars = 1;
            spawnPolice();
        }
    } else {
        policeStars = 0;
    }

    // Remove old segments
    roadSegments.forEach(road => {
        if (road.position.z > player.position.z + 50) {
            road.position.z = player.position.z - 1000;
        }
    });

    // Remove old vehicles
    vehicles = vehicles.filter(v => {
        if (v.position.z > player.position.z + 100) {
            v.dispose();
            return false;
        }
        v.position.z += v.speed * 0.001;
        return true;
    });

    // Update camera
    camera.position.x = player.position.x;
    camera.position.z = player.position.z - 15;

    // Update HUD
    document.getElementById('distance').textContent = (distance / 1000).toFixed(2);
    document.getElementById('score').textContent = score;
    document.getElementById('speed').textContent = Math.floor(speed);
    document.getElementById('policeStars').textContent = policeStars === 1 ? '🚨 CẢNH SÁT TRUY ĐUỔI' : '🔒 An toàn';
    document.getElementById('speedBarFill').style.width = (speed / maxSpeed * 100) + '%';

    // Check collision
    vehicles.forEach(v => {
        if (Math.abs(v.position.x - player.position.x) < 1 && Math.abs(v.position.z - player.position.z) < 3) {
            endGame('Đâm vào xe khác!');
        }
    });
}

function spawnVehicle() {
    let lane = Math.floor(Math.random() * 4);
    let vehicleType = VEHICLES[Math.floor(Math.random() * VEHICLES.length)];

    let vehicle = BABYLON.MeshBuilder.CreateBox('vehicle', { width: 1.5, height: 1, depth: 2.5 }, scene);
    vehicle.position = new BABYLON.Vector3((lane - 1.5) * 2, 0.5, player.position.z - 100);
    vehicle.material = new BABYLON.StandardMaterial('vehicleMat', scene);
    vehicle.material.emissiveColor = vehicleType.color;
    vehicle.speed = vehicleType.speed + Math.random() * 5;
    vehicle.checkCollisions = true;

    vehicles.push(vehicle);
}

function spawnObstacle() {
    let lane = Math.floor(Math.random() * 4);
    let obstacle = BABYLON.MeshBuilder.CreateBox('obstacle', { width: 0.8, height: 0.8, depth: 0.8 }, scene);
    obstacle.position = new BABYLON.Vector3((lane - 1.5) * 2, 0.5, player.position.z - 100);
    obstacle.material = new BABYLON.StandardMaterial('obstacleMat', scene);
    obstacle.material.emissiveColor = new BABYLON.Color3(1, 1, 0);
    obstacle.checkCollisions = true;

    vehicles.push(obstacle);
}

function spawnPolice() {
    for (let i = 0; i < 2; i++) {
        let police = BABYLON.MeshBuilder.CreateBox('police', { width: 1.5, height: 1, depth: 3 }, scene);
        police.position = new BABYLON.Vector3(i === 0 ? -3 : 3, 0.5, player.position.z - 80);
        police.material = new BABYLON.StandardMaterial('policeMat', scene);
        police.material.emissiveColor = new BABYLON.Color3(0, 0, 0);
        police.speed = 35;
        police.checkCollisions = true;
        vehicles.push(police);
    }
}

function endGame(reason) {
    gameRunning = false;
    gameOver = true;

    if (distance > personalBest) {
        personalBest = distance;
        localStorage.setItem('personalBest', personalBest);
    }

    document.getElementById('finalDistance').textContent = (distance / 1000).toFixed(2);
    document.getElementById('finalScore').textContent = score;
    document.getElementById('personalBest').textContent = (personalBest / 1000).toFixed(2);
    document.getElementById('deathReason').textContent = reason;
    document.getElementById('gameOverScreen').classList.add('show');
}

function startGame() {
    document.getElementById('mainMenu').classList.add('hidden');
    document.getElementById('gameOverScreen').classList.remove('show');
    document.getElementById('gameHUD').style.display = 'block';

    gameRunning = true;
    gameOver = false;
    distance = 0;
    score = 0;
    speed = 20;
    policeStars = 0;
    currentLane = 1;
    player.position = new BABYLON.Vector3(0, 0.5, 0);

    vehicles.forEach(v => v.dispose());
    vehicles = [];
}

function restartGame() {
    startGame();
}

function goToMenu() {
    document.getElementById('mainMenu').classList.remove('hidden');
    document.getElementById('gameOverScreen').classList.remove('show');
    document.getElementById('gameHUD').style.display = 'none';
}

function showStats() {
    alert(`🏆 THÀNH TÍCH\n\nKỷ lục: ${(personalBest / 1000).toFixed(2)} km\nSố lần chơi: ${localStorage.getItem('plays') || 0}`);
}

function showSettings() {
    alert('⚙ CÀI ĐẶT\n\nChỉnh sửa từ menu sắp tới!');
}

// Start
window.addEventListener('load', () => {
    initGame();
    document.getElementById('gameHUD').style.display = 'none';
});