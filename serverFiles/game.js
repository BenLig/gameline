const GameParam = require('../public/js/GameParam.js');
const ProtocolHelper = require('../public/js/ProtocolHelper.js');
const  { Stats, WrapCoord, Alien, Collision, Bullet, PlayerStatus, PlayerServer, Wall, Stone } = require('./../public/js/GameObjects.js');

class GameServer {

    static broadCastTo = {
        ONLY_IN_GAME_PLAYERS: 0,
        ALL_PLAYERS: 1
    }
    
    constructor(gameWidth = 1400, gameHeight = 700, gameParam = new GameParam()) {
        this.vibrantColors = [
            "#FF33FF", "#33FF57", "#33C3FF", "#FF5733", "#C70039", "#900C3F",
            "#581845", "#28A745", "#FF4500", "#FFD700", "#ADFF2F", "#00FF7F",
            "#00BFFF", "#FFC300", "#1E90FF", "#FF69B4", "#8A2BE2", "#DA70D6",
            "#7FFF00", "#FF5733"
        ];
        this.functionHandleonPlayerMessageEvent = {
            'LEFT': this.onPlayer_LEFT.bind(this),
            'RIGHT':this.onPlayer_RIGHT.bind(this),
            'FIRE':this.onPlayer_FIRE.bind(this),
            'ACCELERATE':this.onPlayer_ACCELERATE.bind(this),
            'DEFAULTSPEED':this.onPlayer_DEFAULTSPEED.bind(this),
            'RETURN':this.onPlayer_RETURN.bind(this),
            'SET PLAYER NAME':this.onPlayer_SET_PLAYER_NAME.bind(this),
            'SET GAME DATA':this.onPlayer_SET_GAME_DATA.bind(this),
            'ENTER IN GAME':this.onPlayer_ENTER_IN_GAME.bind(this),
            'EXIT GAME':this.onPlayer_EXIT_GAME.bind(this)
           };

        this.nextPlayerColor = 0;
        this.gameObjects = [];
        this.gamePlayers = new Map();
        this.gameData = { gameWidth, gameHeight, gameParam };
        this.wrapCoord = new WrapCoord(gameWidth, gameHeight);
        this.objectsCpt = 0;
        this.oldTimeStamp = null;
        this.refresh = 0;

        for (let i = 0; i < 2; i++) {				
            const stone = this.generateStone(false);
            this.gameObjects.push(stone);
        }
        for (let i = 0; i < 2; i++) {				
            const alien = this.generateAlien();
            this.gameObjects.push(alien);
        }
    }

    getObjectId() {
        return this.objectsCpt++;
    }

    chercheUnePlace(width, height) {
        let trouve = false;
        let x, y;

        for (let attempt = 0; attempt < 30 && !trouve; attempt++) {
            x = 50 + Math.random()*this.gameData.gameWidth - 25;
            y = 50 + Math.random()*this.gameData.gameHeight - 25;
            let coord1 = { x1:x - 75, y1:y - 75, x2:x + width + 75, y2:y + height + 750};
            
            trouve = !this.gameObjects.some((obj) => {
                let coord2 = obj.getCoordinatesForCollisionDetection();
                return !obj.isDestroyed && this.detectACollision(coord1.x1, coord1.y1, coord1.x2, coord1.y2, coord2.x1, coord2.y1, coord2.x2, coord2.y2);
            });
        }
        if (!trouve) {
            console.warn("Aucune place libre trouvée après 30 recherches; utilisation de la dernière position testée");
        }
        return {x, y};
    }

    generateStone() {
        const width = Math.random()*50 + Stone.minSize;
        const height = Math.random()*50 + Stone.minSize;
        const place = this.chercheUnePlace(width, height);
        const vx = 1-Math.random()*2;
        const vy = 1-Math.random()*2;
        const speed = (Math.random()*10)*20+5;

        return new Stone(this.getObjectId(), null, place.x, place.y, width, height, vx, vy, speed);
    }

    generateAlien() {
        const width = Math.random()*20 + 10;
        const place = this.chercheUnePlace(width, width);
        const vx = 1-Math.random()*2;
        const vy = 1-Math.random()*2;
        const speed = Math.random()*50+10;

        return new Alien(this.getObjectId(), null, place.x, place.y, vx, vy, width, width / 2, speed, 2*Math.floor(Math.random()*9+3));
    }

    /* ****************************************************** *
    *   Gestion des échanges entre client et serveur 
    * ****************************************************** */

    // @param to : valeur de GameServer.broadCastTo
    broadCast(json, to) {
        this.gamePlayers.forEach((playerServer, id) => {
            if (to == GameServer.broadCastTo.ALL_PLAYERS || playerServer.status == PlayerStatus.IN_GAME) {
                playerServer.wsConnection.send(json); 
            }
        });
    }

    onConnectedPlayer(id, wsConnection) {
        //Envoyer au nouveau client les données du jeu
        this.gameData.text = 'SET GAME DATA';
        wsConnection.send(JSON.stringify(this.gameData));

        //Créer le joueur à l'état INIT et destroyed
        console.log("New game player id " + id);
    
        const playerServer = new PlayerServer(id, 0, 0, 0, 
                                            this.vibrantColors[this.nextPlayerColor++ % this.vibrantColors.length],  
                                            PlayerStatus.INIT, wsConnection, this.onEndOfBonus.bind(this));
        playerServer.setDestroyed(true); 
        //Stocker ce joueur (il contient la connexion)
        this.gameObjects.push(playerServer);
        this.gamePlayers.set(id, playerServer);
        
        //Partager à tous le nouveau joueur (dont le joueur INIT) 
        let jsonObj = playerServer.toJson();
        jsonObj.text = 'NEW PLAYER';
        this.broadCast(JSON.stringify(jsonObj), GameServer.broadCastTo.ALL_PLAYERS);

        //Communiquer à ce joueur tous les autres joueurs existants
        this.gamePlayers.forEach(obj => {
            if (obj != playerServer) {
                let jsonObj = obj.toJson();
                jsonObj.text = 'NEW ' + obj.type.toUpperCase();
                wsConnection.send(JSON.stringify(jsonObj));                    
            }
        });
    }

    onDeconnectedPlayer(id, wsConnection) {
        const player = this.gamePlayers.get(id); 
        if (player) {
            player.setDestroyed();
            player.type = 'DELETED';
            this.gamePlayers.delete(id);
            this.broadCast(JSON.stringify({text:'PLAYER DELETED', id:id}), GameServer.broadCastTo.ALL_PLAYERS);
        }
    }

    onReconnectedPlayer(id, wsConnection, message) {
        //console.log("SET ID : ");
        //console.log(message);        
        this.gamePlayers.forEach((playerServer, id) => {
            console.log(id + " => " + playerServer.id + " = " + playerServer.name);
        });
        
        let player = this.gamePlayers.get(id);
        if (player == null) {
            console.log("Player non retrouvé, on le supprime pour le recréer avec l'ID du client en repassant par l'accueil");
            wsConnection.send(JSON.stringify({text:'PLAYER DELETED', id:id}));
            this.broadCast(JSON.stringify({text:'PLAYER DELETED', id:id}), GameServer.broadCastTo.ALL_PLAYERS);
            this.onConnectedPlayer(id, wsConnection);
            console.log("onConnectedPlayer appelé");
            this.onPlayer_SET_PLAYER_NAME(id, wsConnection, message);
            console.log("onSetPlayerName appelé");
            return false;
        } else {
            player.isDestroyed = false;
            player.wsConnection = wsConnection;
            console.log("PLayer retrouvé");
            return true;
        } 
    }

    // Appelé quand le client donne son nom
    onPlayer_SET_PLAYER_NAME(id, wsConnection, jsonMessage) {
        let playerServer = this.gamePlayers.get(id);
        playerServer.status = PlayerStatus.WAITING;
        playerServer.name = jsonMessage.playerName;
        console.log("Player playerName " + playerServer.name + " pour id " + id);
        let jsonObj = playerServer.toJson();
        jsonObj.text = 'UPDATE OBJECT';
        this.broadCast(JSON.stringify(jsonObj), GameServer.broadCastTo.ALL_PLAYERS);
    }

    // Permet de faire sortir tous les joueurs avec une raison propre à chacun
    // funSetCodeExitReason optionnel : (playerServer) => code exit reason de ProtocolHelper
    exitAllPlayers(funSetCodeExitReason) {
        //Faire sortir tout le monde
        this.gamePlayers.forEach(playerServer => {
            this.exitPlayerParty(playerServer);
        });
        this.gamePlayers.forEach(playerServer => {
            let objJson = playerServer.toJson();
            objJson.text = 'EXIT GAME';
            objJson.message = `${playerServer.name} quitte le jeu`;
            objJson.codeExitReason = funSetCodeExitReason?.(playerServer);            
            this.broadCast(JSON.stringify(objJson), GameServer.broadCastTo.ALL_PLAYERS);
        });
   }

    // Le joueur peut envoyer un paramétrage qui prend le dessus
    // cela fait sortir tout le monde qui se met à niveau
    onPlayer_SET_GAME_DATA(id, wsConnection, jsonMessage) {
        this.gameData.gameParam.updateFromJson(jsonMessage.gameParam);
        //Faire sortir tout le monde
        this.exitAllPlayers(() => ProtocolHelper.ExitReasons.GAME_DATA_CHANGED);

        // Communiquer les nouveaux paramètres
        this.gameData.text = 'SET GAME DATA';
        this.broadCast(JSON.stringify(this.gameData), GameServer.broadCastTo.ALL_PLAYERS);
        console.log("SET GAME DATA : " + this.gameData.gameParam.accessRoomInGame);
    }

    onEndOfBonus(playerServer) {
        let jsonObj = playerServer.toJson();
        jsonObj.text = 'UPDATE OBJECT';
        if (playerServer.bonus == PlayerServer.TypeBonus.INVISIBLE) {
            jsonObj.message = `${playerServer.name} redevient visible`;
        } else {
            jsonObj.message = `${playerServer.name} perd son super canon`;
        }
        this.broadCast(JSON.stringify(jsonObj), GameServer.broadCastTo.ONLY_IN_GAME_PLAYERS);
    }

    // A appeler lorsque le joueur quitte le jeu de lui-même ou parce qu'il a explosé
    // met à jour son état et transmet au client les score
    // attention : il faut transmettre aux autres joueurs le nouvel état
    exitPlayerParty(player) {
        player.status = PlayerStatus.WAITING;
        player.setDestroyed();                           
        //Gestion des statistiques
        player.endParty();
        this.gamePlayers.forEach((p, key) => {
            let jsonWithStats = p.toJsonWithUpdatedStats();
            jsonWithStats.text = "UPDATE OBJECT";                               
            player.wsConnection.send(JSON.stringify(jsonWithStats));
        });
    }

    //Le joueur demande à quitter le jeu
    onPlayer_EXIT_GAME(id, wsConection) {
        let playerServer = this.gamePlayers.get(id);
        this.exitPlayerParty(playerServer);
        let objJson = playerServer.toJson();
        objJson.text = 'EXIT GAME';
        objJson.message = `${playerServer.name} quitte le jeu`;
        objJson.codeExitReason = ProtocolHelper.ExitReasons.USER_ESCAPE;
        this.broadCast(JSON.stringify(objJson), GameServer.broadCastTo.ALL_PLAYERS);
    }

    addPlayerIntoTheGame(id, wsConnection) {
        //On récupère le joueur qu'on réinitialise (il a déjà pu faire une partie)
        let playerServer = this.gamePlayers.get(id);

        //Recherche un endroit sans pierres autour
        const place = this.chercheUnePlace();
        const r = (Math.random()*360) * Math.PI/360;
        playerServer.reInit(place.x, place.y, r, PlayerStatus.IN_GAME);
        
        //Informer le joueur qu'il peut rentrer
        let jsonObj = playerServer.toJson();
        jsonObj.text = 'ENTER IN GAME';
        wsConnection.send(JSON.stringify(jsonObj));                    

        //On lui transmet tous les objets, sauf ceux détruits à moins que ça ne soit un joueur
        //comme ça il a toujours la liste des joueurs à jour. 
        // ... sauf lui-même qu'on transmet via une ENTER IN GAME dédié
        this.gameObjects.forEach(obj => {
            if ((obj != playerServer) && (!obj.isDestroyed || obj.type == PlayerServer.type)) { 
                let jsonObj = obj.toJson();
                jsonObj.text = 'NEW ' + obj.type.toUpperCase();
                wsConnection.send(JSON.stringify(jsonObj));                    
            }
        }); 

        jsonObj.text = 'UPDATE OBJECT';
        jsonObj.message = `${playerServer.name} entre dans le jeu`;
        this.broadCast(JSON.stringify(jsonObj), GameServer.broadCastTo.ALL_PLAYERS);
    }

    //Appelé quand le client veut démarrer son jeu 
    onPlayer_ENTER_IN_GAME(id, wsConnection) {
        //Si la salle est occupée et qu'on est en mode salle fermée, on ne donne pas suite
        if (this.gameData.gameParam.accessRoomInGame == GameParam.AccessRoomInGame.ROOM_CLOSED) {
            let playersInGame = false;
            this.gamePlayers.forEach(player => {
                playersInGame = playersInGame || (player.status == PlayerStatus.IN_GAME); 
            });
            if (playersInGame) {
                return;
            } 
            // Pour tous les joueurs en attente, les faire rentrer
            this.gamePlayers.forEach((player, id) => {
                if (player.status == PlayerStatus.WAITING) {
                    this.addPlayerIntoTheGame(id, player.wsConnection);
                } 
            });
        } else {
            // Faire rentrer ce joueur
            this.addPlayerIntoTheGame(id, wsConnection);
        }
    }

    onPlayer_LEFT(id, wsConnection, jsonMessage) {
        this.gamePlayers.get(id).left = (jsonMessage.value == 'true');
    }

    onPlayer_RIGHT(id, wsConnection, jsonMessage) {
        this.gamePlayers.get(id).right = (jsonMessage.value == 'true');
    }

    generateNewBulletFromPlayer(player, i) {
        let bullet = new Bullet(this.getObjectId(), null,
            player.x + player.vx * (player.height + Bullet.defaultWidth * 1 * i), 
            player.y + player.vy * (player.height + Bullet.defaultWidth * 1 * i), 
            player.vx, player.vy, player.color, player, null, 
                () => { // on destroyed bullet
                    // avec le bonus canon on peut avoir plus de missile en circulation qu'on en a vraiment compté 
                    player.nbBulletAlive = Math.min(player.nbBulletAlive - 1, 0); 
                    let bulletJson = bullet.toJson();
                    bullet.text = 'UPDATE OBJECT';
                    this.broadCast(JSON.stringify(bulletJson), GameServer.broadCastTo.ONLY_IN_GAME_PLAYERS);
            });
        return bullet;
    }

    onPlayer_FIRE(id) {
        const player = this.gamePlayers.get(id);
        let bonusBullet = (player.bonus == PlayerServer.TypeBonus.SUPER_CANON);
        if (player.nbBulletAlive <= player.maxBullets) {
            let nbBullet = (bonusBullet ? 3 : 1);
            for (let i = 0; i < nbBullet; i++) {
                let bullet = this.generateNewBulletFromPlayer(player, 2*(i+1));
                let jsonBullet = bullet.toJson();
                jsonBullet.text = 'NEW BULLET';
                this.broadCast(JSON.stringify(jsonBullet), GameServer.broadCastTo.ONLY_IN_GAME_PLAYERS); 
                this.gameObjects.push(bullet);
            }
            player.nbBulletAlive++;
        }   
    }

    onPlayer_ACCELERATE(id) {
        const player = this.gamePlayers.get(id);
        player.speed = PlayerServer.accelerateSpeed;
        let obj1Json = player.toJson();
        obj1Json.text = 'UPDATE OBJECT';
        this.broadCast(JSON.stringify(obj1Json), GameServer.broadCastTo.ONLY_IN_GAME_PLAYERS);
    }

    onPlayer_DEFAULTSPEED(id) {
        const player = this.gamePlayers.get(id);
        player.speed = PlayerServer.defaultSpeed;
        let obj1Json = player.toJson();
        obj1Json.text = 'UPDATE OBJECT';
        this.broadCast(JSON.stringify(obj1Json), GameServer.broadCastTo.ONLY_IN_GAME_PLAYERS);
    }

    onPlayer_RETURN(id) {
        const player = this.gamePlayers.get(id);
        player.r += Math.PI;
        player.vy = Math.sin(player.r);
        player.vx = Math.cos(player.r);    
        let obj1Json = player.toJson();
        obj1Json.text = 'UPDATE OBJECT';
        this.broadCast(JSON.stringify(obj1Json), GameServer.broadCastTo.ONLY_IN_GAME_PLAYERS);
    }

    onJsonMessage(id, wsConnection, jsonMessage) {
        let text = jsonMessage.text; 
        let fun = this.functionHandleonPlayerMessageEvent[text];
        fun?.(id, wsConnection, jsonMessage);
    }

    detectACollision(o1x, o1y, o1x2, o1y2, o2x, o2y, o2x2, o2y2) {
        return o1x <= o2x2 && o1x2 >= o2x && o1y <= o2y2 && o1y2 >= o2y;
    } 

    //Fonction qui va comparer chaque objet pour détecter leur collision et la gérer
    detectCollisions() {

        //this.gameObjects = this.gameObjects.filter((obj) => obj.isDestroyed && obj.type != PlayerServer.type);
        this.gameObjects.sort((a, b) => a.getCoordinatesForCollisionDetection().x1 - b.getCoordinatesForCollisionDetection().x1);

        for (let i = this.gameObjects.length - 1; i >= 0; i--) {
            let obj1 = this.gameObjects[i];
            if (obj1.isDestroyed) { // on nettoie le tableau
                if (obj1.type != PlayerServer.type) {
                    this.gameObjects.splice(i, 1);
                    i = Math.min(i + 1, this.gameObjects.length - 1);
                }
                continue;
            } 
            for (let j = i - 1; j >= 0; j--) {
                let obj2 = this.gameObjects[j];
                if (obj2.isDestroyed) {
                    continue;
                }

                //Ordonner les coordonnées des objets
                let coord1 = obj1.getCoordinatesForCollisionDetection();
                let coord2 = obj2.getCoordinatesForCollisionDetection();

                // Si le bord gauche de B dépasse le bord droit de A, on arrête la boucle
                if (coord2.x1 > coord1.x2) break;
                
                if (this.detectACollision(coord1.x1, coord1.y1, coord1.x2, coord1.y2, coord2.x1, coord2.y1, coord2.x2, coord2.y2)) {
                    // Si collision déjà identifiée, on s'en va
                    if (obj1.collision.isInColliding(obj2)) continue;

                    obj1.collision.setColliding(true, obj2);
                    obj2.collision.setColliding(true, obj1);
                    let bullet = this.selectByType(obj1, obj2, Bullet.type);
                    let stone = this.selectByType(obj1, obj2, Stone.type);
                    let alien = this.selectByType(obj1, obj2, Alien.type);
                    let playerCollided = this.selectByType(obj1, obj2, PlayerServer.type);

                    let messageDeScore = null;
                    let messageDeCollision = "";
                    // Explosion sauf si c'est la rencontre de 2 bullets
                    if (!(obj1.type == Bullet.type && obj2.type == Bullet.type)) {
                        let jsonExplosion = {text : 'NEW EXPLOSION', x : (coord2.x1+coord2.x2)/2, y : (coord2.y1+coord2.y2)/2, t : 2};
                        this.broadCast(JSON.stringify(jsonExplosion), GameServer.broadCastTo.ONLY_IN_GAME_PLAYERS);                       
                    }
                    if (playerCollided) {
                        let victimeDe = "";
                        if (alien || stone) {
                            victimeDe = `victime d'un choc avec un${alien ? " alien":"e pierre"}`;
                            playerCollided.r += Math.PI;
                            playerCollided.vy = Math.sin(playerCollided.r);
                            playerCollided.vx = Math.cos(playerCollided.r);    
                        } else if (bullet) {
                            if (bullet.player == playerCollided) {
                                victimeDe = "victime de lui-même";        
                            } else {
                                victimeDe = "victime du tir de " + bullet.player.name;        
                                bullet.player.currentPartyStats.incNbShootOk();
                            }
                        } else {
                            let otherCollided = (obj1 == playerCollided ? obj2 : obj1);
                            if (otherCollided.type == PlayerServer.type) {
                                victimeDe = "victime d'un choc avec " + otherCollided.name;
                            }
                        }
                        
                        playerCollided.lives--;
                        if (playerCollided.lives > 0) {
                            let etat = (playerCollided.lives == 1 ? "très mal" : (playerCollided.lives == 2 ? "mal" : "touché"));
                            messageDeCollision = `${playerCollided.name} est ${etat}, ${victimeDe}`;
                        } else {
                            messageDeCollision = `Le vaisseau de ${playerCollided.name} a explosé, ${victimeDe}`;
                            this.exitPlayerParty(playerCollided);
                            if (bullet && bullet.player.type == PlayerServer.type && bullet.player != playerCollided) {
                                bullet.player.currentPartyStats.incNbKilled();
                                messageDeScore = `Score de ${bullet.player.name} : ${bullet.player.currentPartyStats.score}`;
                            }
                            let jsonPlayerDies = {
                                text : 'PLAYER DIES', id:playerCollided.id, victimeDe:victimeDe, name:playerCollided.name, 
                                x:(coord1.x1+coord1.x2)/2, y:(coord1.y1+coord1.y2)/2, status:playerCollided.status, 
                                codeExitReason:ProtocolHelper.ExitReasons.EXPLOSE 
                            }; 
                            this.broadCast(JSON.stringify(jsonPlayerDies), GameServer.broadCastTo.ALL_PLAYERS);
                        }
                    } 

                    if (bullet && (stone || alien)) {
                        bullet.setDestroyed();
                        if (bullet.player.type == PlayerServer.type) {
                            if ( bullet.player != playerCollided) {
                                bullet.player.currentPartyStats.incNbShootOk();
                            }

                            if (stone && stone.lives-- <= 0) {
                                messageDeCollision = `${bullet.player.name} a cassé une pierre`;
                                if (stone.width <= Stone.minSize) { // Petite pierre cassée 
                                    stone.setDestroyed(true);
                                    if (bullet.player.lives < PlayerServer.defaultLives) {
                                        bullet.player.lives++;
                                        messageDeCollision += ` et a gagné une vie`;
                                    } else if (Math.random() * 10 < 2 && !bullet.player.bonus) {
                                        if (Math.random() * 2 < 1) {
                                            messageDeCollision += ` et devient invisible`;
                                            bullet.player.bonus = PlayerServer.TypeBonus.INVISIBLE;
                                        } else {
                                            messageDeCollision += ` et a un super canon`;
                                            bullet.player.bonus = PlayerServer.TypeBonus.SUPER_CANON;
                                        }
                                        let objJson = bullet.player.toJson();
                                        objJson.text = 'UPDATE OBJECT';
                                        this.broadCast(JSON.stringify(objJson), GameServer.broadCastTo.ONLY_IN_GAME_PLAYERS);
                                    }
                                } else { // La pierre se casse en morceaux
                                    stone.width = Math.max(stone.width/2, Stone.minSize);
                                    stone.height = Math.max(stone.height/2, Stone.minSize);
                                    stone.lives = 2;
                                    let s = new Stone(this.getObjectId(), null,
                                                stone.x + stone.width, stone.y + stone.width, stone.width, stone.height,
                                                -stone.vx, -stone.vy, stone.speed);
                                    let objJson = s.toJson();
                                    objJson.text = 'NEW STONE';
                                    this.broadCast(JSON.stringify(objJson), GameServer.broadCastTo.ONLY_IN_GAME_PLAYERS);
                                    this.gameObjects.push(s);
                                    if (stone.width > Stone.minSize) {
                                        let s = new Stone(this.getObjectId(), null,
                                        stone.x - stone.width, stone.y - stone.width, stone.width, stone.height,
                                        (stone.vx-stone.vx)/2, (stone.vy-stone.vy)/2, stone.speed);
                                        let objJson = s.toJson();
                                        objJson.text = 'NEW STONE';
                                        this.broadCast(JSON.stringify(objJson), GameServer.broadCastTo.ONLY_IN_GAME_PLAYERS);
                                        this.gameObjects.push(s);
                                    }
                                }
                            } 
                            if (alien) {
                                if (alien.hurt()) {
                                    messageDeCollision = `${bullet.player.name} a détruit un alien`;
                                    alien.setDestroyed(true);
                                    bullet.player.currentPartyStats.incNbAlienKilled();
                                    messageDeScore = `Score de ${bullet.player.name} : ${bullet.player.currentPartyStats.score}`;
                                } else {
                                    messageDeCollision = `${bullet.player.name} touche un alien`;
                                }
                            }
                        }   
                    }

                    let vCollision = {x: coord2.x1 - coord1.x1, y: coord2.y1 - coord1.y1};
                    let distance = Math.sqrt((coord2.x1-coord1.x1)*(coord2.x1-coord1.x1) + (coord2.y1-coord1.y1)*(coord2.y1-coord1.y1));
                    let vCollisionNorm = {x: vCollision.x / distance, y: vCollision.y / distance};
                    let vRelativeVelocity = {x: obj1.vx*obj1.speed - obj2.vx*obj2.speed, y: obj1.vy*obj1.speed - obj2.vy*obj2.speed};
                    let speed = vRelativeVelocity.x * vCollisionNorm.x + vRelativeVelocity.y * vCollisionNorm.y;

                    if (speed < 0) {
                        speed = Math.min(50, (obj1.speed + obj2.speed) / 2);
                    }
                    
                    let impulse = speed / (obj1.mass + obj2.mass);
                    if (obj1.type != PlayerServer.type) {
                        obj1.vx -= Math.min(1, (impulse * obj2.mass * vCollisionNorm.x) / obj1.speed);
                        obj1.vy -= Math.min(1, (impulse * obj2.mass * vCollisionNorm.y) / obj1.speed);
                    } 
                    if (obj2.type != PlayerServer.type) {
                        obj2.vx += Math.min(1, (impulse * obj1.mass * vCollisionNorm.x) / obj2.speed);
                        obj2.vy += Math.min(1, (impulse * obj1.mass * vCollisionNorm.y) / obj2.speed);
                    } 

                    let obj1Json = obj1.toJson();
                    obj1Json.text = 'UPDATE OBJECT';
                    obj1Json.message = messageDeCollision;
                    this.broadCast(JSON.stringify(obj1Json), GameServer.broadCastTo.ONLY_IN_GAME_PLAYERS);

                    let obj2Json = obj2.toJson();
                    obj2Json.text = 'UPDATE OBJECT';
                    obj2Json.message = messageDeScore;
                    this.broadCast(JSON.stringify(obj2Json), GameServer.broadCastTo.ONLY_IN_GAME_PLAYERS);    
                }
            }
        }

        //Si la collision ne s'est pas renouvellée elle est supprimée 
        this.gameObjects.forEach(obj => {
            if (!obj.isDestroyed && obj.collision.isColliding && !obj.collision.newCollision) {
                obj.collision.setColliding(false);
            }
        });
    }

    selectByType(obj1, obj2, type) {
        if (obj1.type == type) {
            return obj1;
        }
        if (obj2.type == type) {
            return obj2;
        }
        return null;
    }

    // Fonction à exécuter à chaque cycle d'animation
    gameLoop() {
        if (this.oldTimeStamp == null) {
            this.oldTimeStamp = new Date().getTime();
        }
        const timeStamp = new Date().getTime();
        const secondsPassed = (timeStamp - this.oldTimeStamp) / 1000;
        this.oldTimeStamp = timeStamp;

        //Vérifier si on atteint une limite du jeu
        let playersInGame = { cpt:0, lastPlayer:null };
        let maxPlayersTime = { player:null, time:0 };
        let maxScore = { player:null, score:0 };
        this.refresh++;
        if (this.refresh > 20) {
            //Combien de joueurs dans le jeu, quel score max, quel durée de jeu ?
            this.gamePlayers.forEach(player => { 
                if (player.status == PlayerStatus.IN_GAME) {
                    playersInGame.cpt++;
                    playersInGame.lastPlayer = player;
                    let playerUpdatedPlayingTimeInMs = player.currentPartyStats.getUpdatedPlayingTimeInMs();
                    if (playerUpdatedPlayingTimeInMs > maxPlayersTime.time) {
                        maxPlayersTime = { player: player, time: playerUpdatedPlayingTimeInMs };
                    }
                    if (player.currentPartyStats.score > maxScore.score) {
                        maxScore = { player: player, score: player.currentPartyStats.score };
                    }                   
                }
            });
            // On fait partir tout le monde si on atteint la limite 
            if (this.gameData.gameParam.endOfParty != GameParam.EndOfParty.NONE) {
                if (this.gameData.gameParam.isPartyFinishedByNbPlayerInGame(playersInGame.cpt)) {
                    this.exitAllPlayers(p => 
                        p == playersInGame.lastPlayer ? 
                                    ProtocolHelper.ExitReasons.YOU_ARE_WINNER 
                                : ProtocolHelper.ExitReasons.UNIQUE_PLAYER);
                } else if (this.gameData.gameParam.isPartyFinishedByScore(maxScore.score)) {
                    this.exitAllPlayers(p => 
                        p == maxScore.player ? 
                                    ProtocolHelper.ExitReasons.YOU_ARE_WINNER 
                                : ProtocolHelper.ExitReasons.SCORE_MAX);
                } else if (this.gameData.gameParam.isPartyFinishedByTime(maxPlayersTime.time)) {
                    this.exitAllPlayers(p => 
                        p == playersInGame.lastPlayer ? 
                                    ProtocolHelper.ExitReasons.YOU_ARE_WINNER 
                                : ProtocolHelper.ExitReasons.TIME_UP);
                }
        }
            // (this.gameData.gameParam.accessRoomInGame == GameParam.AccessRoomInGame.ROOM_CLOSED) {
        }
        
        this.gameObjects.forEach(obj => {
            if (!obj.isDestroyed) {
                obj.update(secondsPassed, this.wrapCoord, timeStamp);
                //Le joueur est rafraichi plus régulièrement
                if (obj.type == PlayerServer.type && (obj.left || obj.right || obj.fire 
                                                        || obj.appearBottom || obj.appearRight || obj.appearLeft || obj.appearTop 
                                                        || this.refresh > 20)) {
                    if (maxScore.player) obj.partyMaxScore = maxScore.score;
                    if (playersInGame.lastPlayer) obj.nbPlayers = playersInGame.cpt;
                    let objJson = obj.toJsonWithUpdatedStats();
                    objJson.text = 'UPDATE OBJECT';
                    this.broadCast(JSON.stringify(objJson), GameServer.broadCastTo.ALL_PLAYERS);
                    //Si le joueur venait de franchir un bord, on l'enlève, car s'il était à nouveau transmis
                    //suite à une détection de collision par exemple, il y aurait 2 fois suite la même information
                    //déclenchant une mauvaise tranlation
                    this.wrapCoord.reinitAppear(obj);  
                } else if (obj.type == Alien.type) {
                    let bullets = obj.fire();
                    if (bullets) {
                        bullets.forEach( (newBullet) => {
                            const bullet = new Bullet(this.getObjectId(), null, newBullet.px, newBullet.py,
                                newBullet.vx, newBullet.vy, newBullet.color, obj, newBullet.speed, ()=>{});
                            let objJson = bullet.toJson();
                            objJson.text = 'NEW BULLET';
                            this.broadCast(JSON.stringify(objJson), GameServer.broadCastTo.ONLY_IN_GAME_PLAYERS);
                            this.gameObjects.push(bullet);
                        });
                        let objJson = obj.toJson();
                        objJson.text = 'UPDATE OBJECT';
                        this.broadCast(JSON.stringify(objJson), GameServer.broadCastTo.ONLY_IN_GAME_PLAYERS);    
                    } 
                }
            }
        });
        
        this.detectCollisions();
        
        if (this.refresh > 20) {
            let nbPlayerInGame = playersInGame.cpt;
            let nb30Seconds = Math.ceil(maxPlayersTime.time/30000);
            this.refresh = 0;
            console.log(nb30Seconds + " / " + nbPlayerInGame);
            //Envisager une génération de pierre ou d'alien
            if (Math.random() * 10 < nb30Seconds) {
                let nbStone = 0;
                this.gameObjects.forEach(obj => {
                    if (!obj.isDestroyed && obj.type == Stone.type) {
                        nbStone++;
                    }
                });
                if (nbStone < (4 + nb30Seconds*2) && nbPlayerInGame > 0) {
                    let obj;
                    if (Math.random() * 10 < 4) {
                        obj = this.generateAlien(true);
                    } else {
                        obj = this.generateStone(true);
                    }
                    let objJson = obj.toJson();
                    objJson.text = 'NEW ' + obj.type.toUpperCase();
                    this.broadCast(JSON.stringify(objJson), GameServer.broadCastTo.ONLY_IN_GAME_PLAYERS);
                    this.gameObjects.push(obj);
                }
            }
        }
        
    }
}

module.exports = GameServer;