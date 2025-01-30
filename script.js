const http = require('http');
const fs = require('fs');
const os = require('os');
const networkInterfaces = os.networkInterfaces();
const path = require('path');
const dirName = __dirname + "/public";
const game = require('./serverFiles/game.js');

const WebSocket = require('ws');
const wsClients = new Map();

function uuidv4() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
}

// A la 1ère connection, le client doit demander "GET ID" et le serveur répond un JSON avec l'ID
// puis le client répond ID SET avec l'ID, alors le jeu peut commencer pour le client
function handleWebSocketConnection(wsConnection) {
    console.log("New connection");      
    wsConnection.on('message', (messageAsString) => {
        console.log("Server - onMessage : " + messageAsString);
        const message = JSON.parse(messageAsString);
        if (message.text == 'GET ID') {
            const connectionId = uuidv4();
            wsClients.set(wsConnection, connectionId);
            wsConnection.send('{"id":"' + connectionId + '"}');
        } else if (message.text == 'SET ID') {
            const connectionId = wsClients.get(wsConnection);
            if (connectionId == null) { // c'est une nouvelle connexion
                let ret = game.onReconnectedPlayer(message.id, wsConnection, message);
                wsClients.set(wsConnection, message.id);
            }            
        } else if (message.text == 'ID SET') {
                const connectionId = wsClients.get(wsConnection);
                if (message.id == connectionId) game.onConnectedPlayer(connectionId, wsConnection);
        } else {
            const connectionId = wsClients.get(wsConnection);
            if (connectionId) { 
                game.onJsonMessage(connectionId, wsConnection, message);
            } else {
                console.warn("Message d'un client non reconnu !");
            }
        }        
    });

    wsConnection.on("close", () => {
        console.log("Delete connection");
        const connectionId = wsClients.get(wsConnection);
        wsClients.delete(wsConnection);   
        game.onDeconnectedPlayer(connectionId, wsConnection);
    });

}

// Fonction pour servir les fichiers statiques
function serveFile(res, filePath, contentType) {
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
    if (req.url === '' || req.url === '/') {
        // Si la requête est pour la page d'accueil
        const filePath = path.join(dirName, 'gameline.html');        
        serveFile(res, filePath, 'text/html');
    } else if (req.url.search('.html') > 0) {
        const urlFilePath = req.url.substring(0, req.url.search('.html') + 5)
		const filePath = path.join(dirName, urlFilePath);
        serveFile(res, filePath, 'text/html');
	} else if (req.url.endsWith('css')) {
        const filePath = path.join(dirName, req.url);
        serveFile(res, filePath, 'text/css');
	} else if (req.url.endsWith('js')) {
        const filePath = path.join(dirName, req.url);
        serveFile(res, filePath, 'text/javascript');
    } else if (req.url.endsWith('png')) {
        const filePath = path.join(dirName, req.url);
        serveFile(res, filePath, 'img/png');
    } else if (req.url.endsWith('jpg')) {
        const filePath = path.join(dirName, req.url);
        serveFile(res, filePath, 'img/jpeg');
    } else {
        // Traiter les requêtes REST
        handleRestRequest(req, res);
    }
});

const wss = new WebSocket.Server({ server });
// new WebSocket.Server({ host: '0.0.0.0', port: 3002 });
wss.on('connection', handleWebSocketConnection);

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

game.init();
game.gameLoop();

