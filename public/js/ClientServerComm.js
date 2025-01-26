class ServerComm {

    constructor(url, port, receiveMessage) {
        this.urlWebSocket = url +":" + port;
        console.log(this.urlWebSocket);            
        this.receiveMessage = receiveMessage;
        this.ws = null;
        this.id = null;
        this.heartbeatInterval = null;
    }


    startHeartbeat() {
        clearInterval(this.heartbeatInterval);
        this.heartbeatInterval = setInterval(() => {
            if (this.ws.readyState === WebSocket.OPEN) {
                this.ws.socket.send(JSON.stringify({ type: "ping" }));
                console.log("Ping envoyé");
            }
        }, 10000); // Ping toutes les 10 secondes
    }
    
    sendMessage(param) {
        this.ws.send(JSON.stringify(param));
    }
    
    async init() {
        let wsConection = this;
        this.ws = await connectToServer(this.urlWebSocket);
        //Si l'identifiant n'est pas encore initialisé, c'est la 1ère connexion
        //sinon c'est une tentative de reconnexion
        if (this.id == null) {
            this.ws.send('{"text": "GET ID" }');
        } else {
            this.ws.send( '{"text": "SET ID", "id":"' + this.id + '"}');
        }

        this.ws.onopen = () => {
            console.log("Connexion établie");
            this.ws.startHeartbeat();
        };

        this.ws.onmessage = (webSocketMessage) => {
            //console.log("Client Receives " + webSocketMessage.data);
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

        this.ws.onclose = (event) => {
            console.log('Connexion fermée');
            console.log(`Code de fermeture : ${event.code}`);
            console.log(`Raison : ${event.reason}`);
          
            if (!event.wasClean) {
                console.error('La connexion a été fermée de manière involontaire.');
                wsConection.init();
            }
          };

        async function connectToServer(urlWebSocket) {
            const ws = new WebSocket(urlWebSocket);
            return new Promise((resolve, reject) => {
                let i = 0;
                const timer = setInterval(() => {
                    if(ws.readyState === 1) {
                        clearInterval(timer)
                        resolve(ws);
                        console.log("WebSocket connecté " + i);
                    } else {
                        if (i++ > 25) {
                            reject();
                            clearInterval(timer);
                            console.error('Echec :-(');
                            wsConection.init();
                        }
                        console.log("WebSocket non connecté " + i);                      
                    }
                }, 100);
            });
        }
    }
}