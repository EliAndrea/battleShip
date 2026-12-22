const board = document.querySelector("#board");
const boardAttack = document.querySelector("#boardAttack");
const position = document.querySelectorAll(".position");
const button = document.querySelector("#button");
const gameMessage = document.querySelector("#gameMessage");
const rotateButton = document.querySelector("#rotateButton");
const autoButton = document.querySelector("#autoButton");
const resetButton = document.querySelector("#resetButton");

let matrix = [];
let matrixAttack = [];
const sizeShip = [5, 4, 3, 2];
const shipNames = ["Portaviones", "Acorazado", "Submarino", "Destructor"];
const positionArray = ["horizontal", "vertical"];
let quantityShip = [1, 1, 1, 2];
let quantityShipPC = [1, 1, 1, 2];
let ship = {};
let shipRandom = {};
let shipOrientation = "horizontal";
let previewCells = [];
let gameStarted = false;
let gameOver = false;
let draggingShip = false;
let lastDragX = null;
let lastDragY = null;
let audioContext;

function showMessage(message){
    gameMessage.textContent = message;
}

function playSound(type){
    try{
        audioContext = audioContext || new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        oscillator.connect(gain);
        gain.connect(audioContext.destination);
        oscillator.frequency.value = type === "hit" ? 520 : type === "miss" ? 190 : 380;
        oscillator.type = "sine";
        gain.gain.setValueAtTime(0.12, audioContext.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.18);
        oscillator.start();
        oscillator.stop(audioContext.currentTime + 0.18);
    }
    catch(error){ /* El juego sigue funcionando si el navegador bloquea el audio. */ }
}

function createMatrix(boardType, matrixType, func, type){
    boardType.innerHTML = "";
    boardType.appendChild(document.createElement("div")).className = "corner-label";
    for(let j=0; j<10; j++){
        const label = document.createElement("div");
        label.className = "axis-label";
        label.textContent = String.fromCharCode(65 + j);
        boardType.appendChild(label);
    }
    matrixType.length = 0;
    for(let i=0; i<10; i++){
        const list = [];
        const rowLabel = document.createElement("div");
        rowLabel.className = "axis-label row-label";
        rowLabel.textContent = i + 1;
        boardType.appendChild(rowLabel);
        for(let j=0; j<10; j++){
            const grid = document.createElement("div");
            grid.className = "grid";
            grid.id = i + "," + j + "," + type;
            grid.dataset.row = i;
            grid.dataset.col = j;
            grid.addEventListener("click", func);
            if(type === "player"){
                grid.addEventListener("pointerenter", () => showShipPreview(grid));
            }
            list.push("");
            boardType.appendChild(grid);
        }
        matrixType.push(list);
    }
}

function shipVector(size){
    const width = size * 27 + 10;
    const center = width / 2;
    let decks = "";
    for(let i=0; i<size; i++){
        const x = 10 + i * 27;
        decks += `<rect x="${x + 3}" y="10" width="21" height="27" rx="4" fill="#d9edf4" stroke="#174e70" stroke-width="1.4"/>`;
        decks += `<path d="M${x + 7} 16 H${x + 20} M${x + 7} 30 H${x + 20}" stroke="#78a9bd" stroke-width="1.2"/>`;
        if(i > 0) decks += `<path d="M${x} 23 H${x + 3}" stroke="#d7eef6" stroke-width="2"/>`;
    }
    return `<svg class="ship-illustration" viewBox="0 0 ${width} 48" role="img" aria-label="Barco visto desde arriba de ${size} casillas"><path d="M${center} 2 Q${width - 1} 12 ${width - 2} 23 Q${width - 1} 37 ${center} 46 Q1 37 2 23 Q1 12 ${center} 2Z" fill="#236b91" stroke="#123c58" stroke-width="2"/>${decks}<path d="M${center} 5 V43" stroke="#9bcbdc" stroke-width="1.4" stroke-dasharray="2 3"/></svg>`;
}
function renderShipOptions(){
    for(let i=0; i<position.length; i++){
        position[i].innerHTML = "";
        const option = document.createElement("button");
        option.type = "button";
        option.className = "shipOption";
        option.dataset.ship = i;
        option.draggable = quantityShip[i] > 0 && !gameStarted;
        option.innerHTML = `<span class="ship-option-name">${shipNames[i]}</span>${shipVector(sizeShip[i])}<span class="ship-option-count">${quantityShip[i]} disponible(s)</span>`;
        option.disabled = quantityShip[i] === 0 || gameStarted;
        option.addEventListener("click", selectShip);
        option.addEventListener("dragstart", event => {
            selectShip(event);
            draggingShip = true;
            lastDragX = null;
            lastDragY = null;
            event.dataTransfer.setData("text/plain", String(i));
            event.dataTransfer.effectAllowed = "move";
            option.classList.add("dragging");
        });
        option.addEventListener("dragend", () => {
            draggingShip = false;
            lastDragX = null;
            lastDragY = null;
            option.classList.remove("dragging");
            clearShipPreview();
        });
        position[i].appendChild(option);
    }
}
function selectShip(event){
    if(gameStarted) return;
    const id = parseInt(event.currentTarget.dataset.ship);
    if(quantityShip[id] > 0){
        ship = { size: sizeShip[id], quantity: quantityShip[id], id: id, position: shipOrientation };
        document.querySelectorAll(".shipOption").forEach(option => option.classList.remove("active"));
        event.currentTarget.classList.add("active");
        showMessage("Arrastra el barco hasta el tablero o pulsa una casilla para colocarlo.");
    }
}

function updateShipOrientation(event){
    if(gameStarted || !ship.size) return;
    if(Math.abs(event.movementX) > Math.abs(event.movementY)) shipOrientation = "horizontal";
    else if(Math.abs(event.movementY) > Math.abs(event.movementX)) shipOrientation = "vertical";
    ship.position = shipOrientation;
    if(event.target.classList.contains("grid")) showShipPreview(event.target);
}

function showShipPreview(grid){
    clearShipPreview();
    if(!ship.size || gameStarted) return;
    const x = parseInt(grid.dataset.row);
    const y = parseInt(grid.dataset.col);
    const valid = canPlaceShip(x, y, ship.size, ship.position);
    for(let i=0; i<ship.size; i++){
        const row = ship.position === "vertical" ? x + i : x;
        const col = ship.position === "horizontal" ? y + i : y;
        if(row < 10 && col < 10){
            const cell = document.getElementById(row + "," + col + ",player");
            cell.classList.add(valid ? "preview-valid" : "preview-invalid");
            cell.classList.add(ship.position === "horizontal" ? "preview-horizontal" : "preview-vertical");
            if(i === 0) cell.classList.add("preview-bow");
            else if(i === ship.size - 1) cell.classList.add("preview-stern");
            else cell.classList.add("preview-middle");
            previewCells.push(cell);
        }
    }
    showMessage((valid ? "Posición válida · " : "Posición no válida · ") + (ship.position === "horizontal" ? "Horizontal" : "Vertical"));
}

function clearShipPreview(){
    previewCells.forEach(cell => {
        cell.classList.remove(
            "preview-valid",
            "preview-invalid",
            "preview-horizontal",
            "preview-vertical",
            "preview-bow",
            "preview-stern",
            "preview-middle"
        );
    });
    previewCells = [];
}

function canPlaceShip(x, y, size, orientation){
    for(let i=0; i<size; i++){
        const row = orientation === "vertical" ? x + i : x;
        const col = orientation === "horizontal" ? y + i : y;
        if(row < 0 || row >= 10 || col < 0 || col >= 10 || matrix[row][col] !== "") return false;
    }
    return true;
}

function placeShip(x, y){
    if(!ship.size || ship.quantity <= 0 || !canPlaceShip(x, y, ship.size, ship.position)){
        showMessage("No se puede colocar ahí: el barco se sale del tablero o se superpone.");
        playSound("error");
        return false;
    }
    for(let i=0; i<ship.size; i++){
        const row = ship.position === "vertical" ? x + i : x;
        const col = ship.position === "horizontal" ? y + i : y;
        matrix[row][col] = "ship";
        document.getElementById(row + "," + col + ",player").classList.add("selected", "ship-placed");
    }
    quantityShip[ship.id]--;
    ship = {};
    clearShipPreview();
    renderShipOptions();
    if(allShipsPlaced()){
        button.disabled = false;
        showMessage("Flota completa. Ya puedes empezar la partida.");
    }
    else showMessage("Barco colocado. Selecciona el siguiente.");
    playSound("place");
    return true;
}

function selectPosition(event){
    if(gameStarted || !event.target.classList.contains("grid")) return;
    placeShip(parseInt(event.target.dataset.row), parseInt(event.target.dataset.col));
}

function allShipsPlaced(){ return quantityShip.every(quantity => quantity === 0); }

function rotateShip(){
    if(!ship.size || gameStarted) return;
    shipOrientation = shipOrientation === "horizontal" ? "vertical" : "horizontal";
    ship.position = shipOrientation;
    showMessage("Orientación manual: " + (shipOrientation === "horizontal" ? "horizontal" : "vertical") + ".");
}

function autoPlaceShips(){
    if(gameStarted) return;
    matrix = Array.from({length: 10}, () => Array(10).fill(""));
    for(let i=0; i<10; i++){
        for(let j=0; j<10; j++) document.getElementById(i + "," + j + ",player").className = "grid";
    }
    quantityShip = [1, 1, 1, 2];
    for(let id=0; id<sizeShip.length; id++){
        const count = id === 3 ? 2 : 1;
        for(let n=0; n<count; n++){
            let placed = false;
            while(!placed){
                const orientation = positionArray[Math.floor(Math.random() * 2)];
                const x = Math.floor(Math.random() * 10);
                const y = Math.floor(Math.random() * 10);
                if(canPlaceShip(x, y, sizeShip[id], orientation)){
                    ship = {size:sizeShip[id], quantity:1, id:id, position:orientation};
                    placed = placeShip(x, y);
                }
            }
        }
    }
    ship = {};
    renderShipOptions();
    button.disabled = !allShipsPlaced();
    showMessage("Flota colocada automáticamente. Puedes empezar o reiniciar para cambiarla.");
}

function startGame(){
    if(gameStarted || gameOver) return;
    if(!allShipsPlaced()){ showMessage("Debes colocar todos los barcos antes de empezar."); return; }
    gameStarted = true;
    createMatrix(boardAttack, matrixAttack, checkShot, "pc");
    quantityShipPC = [1, 1, 1, 2];
    selectPositionRandom();
    button.disabled = true;
    rotateButton.disabled = true;
    autoButton.disabled = true;
    renderShipOptions();
    showMessage("Partida iniciada. Es tu turno.");
}

function selectPositionRandom(){
    for(let i=0; i<quantityShipPC.length; i++){
        while(quantityShipPC[i] > 0){ random(i); quantityShipPC[i]--; }
    }
}

function canPlaceRandomShip(x, y, size, orientation){
    for(let i=0; i<size; i++){
        const row = orientation === "vertical" ? x + i : x;
        const col = orientation === "horizontal" ? y + i : y;
        if(row >= 10 || col >= 10 || matrixAttack[row][col] !== "") return false;
    }
    return true;
}

function random(i){
    let placed = false;
    while(!placed){
        shipRandom.position = positionArray[Math.floor(Math.random() * 2)];
        shipRandom.x = Math.floor(Math.random() * 10);
        shipRandom.y = Math.floor(Math.random() * 10);
        if(canPlaceRandomShip(shipRandom.x, shipRandom.y, sizeShip[i], shipRandom.position)){
            for(let j=0; j<sizeShip[i]; j++){
                const row = shipRandom.position === "vertical" ? shipRandom.x + j : shipRandom.x;
                const col = shipRandom.position === "horizontal" ? shipRandom.y + j : shipRandom.y;
                matrixAttack[row][col] = "ship";
            }
            placed = true;
        }
    }
}

function alreadyShot(value){ return value === "hit" || value === "miss"; }

function checkShot(event){
    if(!gameStarted || gameOver || !event.target.classList.contains("grid")) return;
    const x = parseInt(event.target.dataset.row);
    const y = parseInt(event.target.dataset.col);
    if(alreadyShot(matrixAttack[x][y])){ showMessage("Ya has disparado a esa posición. Elige otra."); return; }
    if(matrixAttack[x][y] === "ship"){
        matrixAttack[x][y] = "hit";
        event.target.classList.add("hit", "hit-animation");
        showMessage("¡Impacto! Vuelve a disparar.");
        playSound("hit");
        if(checkWinner(matrixAttack, "player")) return;
    }
    else{
        matrixAttack[x][y] = "miss";
        event.target.classList.add("miss", "miss-animation");
        showMessage("Agua. Turno del ordenador.");
        playSound("miss");
        shotPc();
    }
}

function shotPc(){
    if(gameOver) return;
    let keepPlaying = true;
    while(keepPlaying && !gameOver){
        const available = [];
        for(let i=0; i<10; i++) for(let j=0; j<10; j++) if(!alreadyShot(matrix[i][j])) available.push([i,j]);
        if(available.length === 0){ checkWinner(matrix, "pc"); return; }
        const shot = available[Math.floor(Math.random() * available.length)];
        const x = shot[0], y = shot[1];
        const cell = document.getElementById(x + "," + y + ",player");
        if(matrix[x][y] === "ship"){
            matrix[x][y] = "hit";
            cell.classList.add("hit", "hit-animation");
            playSound("hit");
            if(checkWinner(matrix, "pc")) return;
            showMessage("El ordenador ha acertado y vuelve a disparar.");
        }
        else{
            matrix[x][y] = "miss";
            cell.classList.add("miss", "miss-animation");
            playSound("miss");
            showMessage("El ordenador ha fallado. Es tu turno.");
            keepPlaying = false;
        }
    }
}

function checkWinner(boardMatrix, player){
    for(let i=0; i<10; i++) if(boardMatrix[i].includes("ship")) return false;
    gameOver = true;
    const resultMessage = player === "pc" ? "Partida terminada. Ha ganado el ordenador." : "Partida terminada. ¡Has ganado!";
    showMessage(resultMessage);
    playSound("win");
    // Deja que se vea primero la última casilla impactada y su animación.
    window.setTimeout(() => window.alert(resultMessage), 550);
    return true;
}

function resetGame(){
    matrix = [];
    matrixAttack = [];
    quantityShip = [1,1,1,2];
    quantityShipPC = [1,1,1,2];
    ship = {};
    shipRandom = {};
    shipOrientation = "horizontal";
    gameStarted = false;
    gameOver = false;
    draggingShip = false;
    clearShipPreview();
    createMatrix(board, matrix, selectPosition, "player");
    boardAttack.innerHTML = "";
    renderShipOptions();
    button.disabled = true;
    rotateButton.disabled = false;
    autoButton.disabled = false;
    showMessage("Partida reiniciada. Coloca tu flota.");
}

board.addEventListener("mousemove", updateShipOrientation);
board.addEventListener("dragover", event => {
    if(!gameStarted && ship.size){
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        if(lastDragX !== null && lastDragY !== null){
            const dx = event.clientX - lastDragX;
            const dy = event.clientY - lastDragY;
            if(Math.abs(dx) > Math.abs(dy)) shipOrientation = "horizontal";
            else if(Math.abs(dy) > Math.abs(dx)) shipOrientation = "vertical";
            ship.position = shipOrientation;
        }
        lastDragX = event.clientX;
        lastDragY = event.clientY;
        const grid = event.target.closest(".grid");
        if(grid) showShipPreview(grid);
    }
});
board.addEventListener("drop", event => {
    event.preventDefault();
    const grid = event.target.closest(".grid");
    if(grid && !gameStarted && ship.size){
        placeShip(parseInt(grid.dataset.row), parseInt(grid.dataset.col));
    }
    clearShipPreview();
    draggingShip = false;
    lastDragX = null;
    lastDragY = null;
});
board.addEventListener("dragleave", event => {
    if(!board.contains(event.relatedTarget)) clearShipPreview();
});
board.addEventListener("mouseleave", clearShipPreview);
board.addEventListener("pointerup", () => { draggingShip = false; });
rotateButton.addEventListener("click", rotateShip);
autoButton.addEventListener("click", autoPlaceShips);
resetButton.addEventListener("click", resetGame);

createMatrix(board, matrix, selectPosition, "player");
renderShipOptions();
button.disabled = true;
showMessage("Selecciona o arrastra un barco hasta el tablero para colocarlo.");
