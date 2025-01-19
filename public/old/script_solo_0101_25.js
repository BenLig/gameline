const http = require('http');
const fs = require('fs');
const path = require('path');
const dirName = __dirname + "/public";
const game = require('./serverFiles/game.js');

const WebSocket = require('ws');
const wss = new WebSocket.Server({ host: '0.0.0.0', port: 3002 });
const wsClients = new Map();

wss.on('connection', handleWebSocketConnection);

function uuidv4() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
}

function handleWebSocketConnection(wsConnection) {
    console.log("New connection");      
    const id = uuidv4();
    const color = Math.floor(Math.random() * 360);
    const metadata = { id, color };
    wsClients.set(wsConnection, metadata);
    wsConnection.on('message', (messageAsString) => {
        console.log(messageAsString);
        const message = JSON.parse(messageAsString);
        const metadata = wsClients.get(wsConnection);
        message.sender = metadata.id;
        message.color = metadata.color;
        const outbound = JSON.stringify(message);
        
        [...wsClients.keys()].forEach((client) => {
          client.send(outbound);
        });
    
    });

    wsConnection.on("close", () => {
        console.log("Delete connection");
        wsClients.delete(wsConnection);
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
            res.end(data);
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
    if (req.url === '/') {
        // Si la requête est pour la page d'accueil
        const filePath = path.join(dirName, 'index.html');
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
    } else if (req.url.endsWith('jpeg')) {
        const filePath = path.join(dirName, req.url);
        serveFile(res, filePath, 'img/jpeg');
    } else {
        // Traiter les requêtes REST
        handleRestRequest(req, res);
    }
});

// Démarrer le serveur
const port = 3001;
const host = '0.0.0.0';
server.listen(port, host, () => {
    console.log(`Serveur en fonctionnement sur http://${host}:${port}`);
});

game.gameLoop();