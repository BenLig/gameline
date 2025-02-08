class ServerComm {

    constructor(url, port, pathname, receiveMessage) {
        this.urlWebSocket = url + (port ? ":" + port : "");
        console.warn("URL = " + this.urlWebSocket);
        this.receiveMessage = receiveMessage;
        this.ws = null;
        this.id = null;
        this.heartbeatInterval = null;
        this.reconnectionData = null;
        this.pathname = pathname;
    }

    setReconnectionData(param) {
        this.reconnectionData = param;
        this.reconnectionData.room = this.pathname;
    }

    startHeartbeat() {
       /* clearInterval(this.heartbeatInterval);
        this.heartbeatInterval = setInterval(() => {
            if (this.ws.readyState === WebSocket.OPEN) {
                this.ws.send(JSON.stringify({ type: "ping" }));
                console.log("Ping envoyé");
            }
        }, 10000); // Ping toutes les 10 secondes*/
    }
    
    sendMessage(param) {
        this.ws.send(JSON.stringify(param));
    }

    isReadyState() {
        return this.ws.readyState == WebSocket.OPEN;
    }

    init() {
        // Connexion au WebSocket
        this.ws = new ReconnectingWebSocket(this.urlWebSocket);

        // Gestion des événements
        this.ws.onopen = () => {
            console.log('Connecté au serveur WebSocket');
            //Si l'identifiant n'est pas encore initialisé, c'est la 1ère connexion
            //sinon c'est une tentative de reconnexion
            if (this.id == null) {
                console.log('send get id');
                let message = { text: "GET ID", room: this.pathname };
                this.ws.send(JSON.stringify(message));
            } else {
                console.log('send set id');
                this.reconnectionData.text = "SET ID";
                this.ws.send(JSON.stringify(this.reconnectionData));
            }
        };

        this.ws.onmessage = (webSocketMessage) => {
            //console.log('Message reçu:', webSocketMessage.data);
            const messageBody = JSON.parse(webSocketMessage.data);
            if (this.id == null) {
                //Le premier message reçu du serveur doit être l'ID attribué au client
                this.id = messageBody.id;
                console.log("ID CLIENT : " + this.id)
                this.ws.send('{"text":"ID SET", "id":"' + this.id + '"}');
            } else {
                this.receiveMessage(messageBody);    
            }
        };

        this.ws.onclose = () => {
            console.warn('Connexion fermée, tentative de reconnexion...');
        };
    }   
}
