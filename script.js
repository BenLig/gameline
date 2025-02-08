const http = require('http');
const fs = require('fs');
const os = require('os');
const networkInterfaces = os.networkInterfaces();
const path = require('path');
const dirName = __dirname + "/public";
const WebSocket = require('ws');
const GameServer = require('./serverFiles/game.js');
//Permet d'identifier les salles existantes et le besoin d'en créer une nouvelle ou pas
//clé = nom de la salle, valeur = { game, players, cptMessage }
const gameRooms = new Map();
//Permet de retrouver pour un client l'id unique qui permet de l'identifier et sa salle 
//clé = wsConnection, valeur = { id / gameRoom }
const wsClients = new Map();

//Retourne une salle existante ou la créée si besoin
function getOrCreateGameRoom(roomName) {
    let gameRoom = gameRooms.get(roomName);
    if (! gameRoom) {
        gameRoom = { 
                game:new GameServer(), 
                players: new Map(), 
                cptMessage:0 };
        gameRooms.set(roomName, gameRoom);
    }
    return gameRoom;        
}

function uuidv4() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
}

// A la 1ère connection, le client doit demander "GET ID" et le serveur répond un JSON avec l'ID
// puis le client répond ID SET avec l'ID, alors le jeu peut commencer pour le client
function handleNewConnection(wsConnection) {
    console.log("New connection");      
    wsConnection.on('message', (messageAsString) => {
        //console.log("Server - onMessage : " + messageAsString);
        const message = JSON.parse(messageAsString);
        let client = wsClients.get(wsConnection);
        if (!client) { // client inconnu il faut l'initier à partir du protocole
            if (message.text == 'GET ID') {       // soit primo connexion
                const gameRoom = getOrCreateGameRoom(message.room);
                client = { id:uuidv4(), gameRoom:gameRoom };
                wsClients.set(wsConnection, client);
                wsConnection.send(`{"id":"${client.id}"}`);
            } else if (message.text == 'SET ID') { // soit reconnexion
                client = { id:message.id, gameRoom: getOrCreateGameRoom(message.room) };
                wsClients.set(wsConnection, client);
                client.gameRoom.game.onReconnectedPlayer(client.id, wsConnection, message);
            } else {
                console.warn("Message non compris d'un client non reconnu : " + messageAsString);
            }         
        } else if (message.text == 'ID SET') { 
            client.gameRoom.cptMessage++;
            if (message.id == client.id) client.gameRoom.game.onConnectedPlayer(client.id, wsConnection);
        } else { // transférer le message au jeu
            client.gameRoom.cptMessage++;
            client.gameRoom.game.onJsonMessage(client.id, wsConnection, message);
        }        
    });

    wsConnection.on("close", () => {
        console.log("Delete connection");
        const client = wsClients.get(wsConnection);
        if (client) { // déconnexion d'un client non connu 
            wsClients.delete(wsConnection);   
            client.gameRoom.game.onDeconnectedPlayer(client.id, wsConnection);
        }
    });

}

// Fonction pour servir les fichiers statiques
function serveFile(res, filePath, contentType) {
    console.log("serve file");
    fs.readFile(filePath, (err, data) => {
        if (err) {
            res.writeHead(500, { 'Content-Type': 'text/plain' });
            res.end('Erreur interne du serveur');
        } else {
            res.writeHead(200, { 'Content-Type': contentType });
            if (filePath.endsWith("gameline.html")) {
                let fileContent = data.toString();
                fileContent = fileContent.replaceAll("<SERVER_COMM_PORT>", port);
                console.log(filePath);
                res.end(fileContent);
            } else {
                res.end(data);
            }
        }
    });
}

// Fonction pour traiter les requêtes REST
function handleRestRequest(req, res) {
    if (req.method === 'GET' && req.url === '/api/data') {
        // Exemple de réponse REST : données JSON
        const data = { message: 'Voici des données REST' };
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(data));
    } else if (req.method === 'POST' && req.url === '/api/data') {
        // Lecture du corps de la requête POST
        let body = '';
        req.on('data', chunk => {
            body += chunk;
        });
        req.on('end', () => {
            const parsedData = JSON.parse(body);
            const responseData = { message: 'Données reçues', receivedData: parsedData };
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(responseData));
        });
    } else {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Page non trouvée');
    }
}

// Créer le serveur
const server = http.createServer((req, res) => {
    if (req.url === '' || req.url === '/' || req.url.search('\\.') < 0) {
        // Si la requête est pour la page d'accueil, soit termine par / soit par un mot sans "."
        const filePath = path.join(dirName, 'gameline.html');        
        serveFile(res, filePath, 'text/html');
    } else if (req.url.search('\\.html') > 0) {
        const urlFilePath = req.url.substring(0, req.url.search('\\.html') + 5) // extrait la partie path sans param
		const filePath = path.join(dirName, urlFilePath);
        serveFile(res, filePath, 'text/html');
	} else if (req.url.endsWith('.css')) {
        const filePath = path.join(dirName, req.url);
        serveFile(res, filePath, 'text/css');
	} else if (req.url.endsWith('.js')) {
        const filePath = path.join(dirName, req.url);
        serveFile(res, filePath, 'text/javascript');
    } else if (req.url.endsWith('.png')) {
        const filePath = path.join(dirName, req.url);
        serveFile(res, filePath, 'img/png');
    } else if (req.url.endsWith('.jpg')) {
        const filePath = path.join(dirName, req.url);
        serveFile(res, filePath, 'img/jpeg');
    } else {
        // Traiter les requêtes REST
        handleRestRequest(req, res);
    }
});

const wss = new WebSocket.Server({ server });
// new WebSocket.Server({ host: '0.0.0.0', port: 3002 });
wss.on('connection', handleNewConnection);

const regexWifi = /wi-fi/i;
const regexWlan = /wlan/i;
let host = '0.0.0.0';

// Itérer sur chaque interface réseau
for (const interfaceName in networkInterfaces) {
    if (regexWifi.test(interfaceName) || regexWlan.test(interfaceName)) {
        interface = networkInterfaces[interfaceName]; 
        
    networkInterfaces[interfaceName].forEach((address) => {
        if (address.family == 'IPv4') {
            host = address.address;
        }
    });
  }
}

// Démarrer le serveur  
const port = process.env.PORT || 30001;
host = process.env.IP || host;
//const host = '127.0.0.1';
server.listen(port, host, () => {
    console.log(`Serveur en fonctionnement sur http://${host}:${port}`);
});


function gameLoop() {
    gameRooms.forEach(gameRoom => {
        gameRoom.game.gameLoop();
    });

    // Relance l'animation après un court délai
    setTimeout(gameLoop, 1000/80);  // ~60 FPS
}

//Chaque message de la salle génère +1 au compteur qui est régulièrement remis à 0
//s'il reste à 0 après 2min la salle est supprimée
function checkGame() {
    gameRooms.forEach((gameRoom, roomName) => {
        if (gameRoom.cptMessage == 0) {
            gameRooms.delete(roomName);
            console.log("Suppression de la salle " + roomName);
        } else {
            gameRoom.cptMessage = 0;
        }
    });
    setTimeout(checkGame, 120000);
}

gameLoop();
checkGame();