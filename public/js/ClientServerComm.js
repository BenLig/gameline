class ServerComm {

    constructor(receiveMessage) {
        this.receiveMessage = receiveMessage;
        this.ws = null;
        this.id = null;
    }

    sendMessage(param) {
        this.ws.send(JSON.stringify(param));
    }
    
    async init() {
        this.ws = await connectToServer();
        this.ws.send("GET ID");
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
              // Vous pouvez tenter de vous reconnecter ici.
            }
          };

        async function connectToServer() {
            let urlWebSocket = "ws://" + window.location.host.replace(/:\d+/, "") + ":3002";
            console.log(urlWebSocket);
            const ws = new WebSocket(urlWebSocket);
            return new Promise((resolve, reject) => {
                let i = 0;
                const timer = setInterval(() => {
                    if(ws.readyState === 1) {
                        clearInterval(timer)
                        resolve(ws);
                        console.log("WebSocket connecté");
                    } else {
                        if (i++ > 10) {
                            reject();
                            clearInterval(timer)
                        }
                        console.log("WebSocket non connecté" + i);                      
                    }
                }, 100);
            });
        }
    }
}