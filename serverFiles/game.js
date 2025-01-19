const  { Collision, Bullet, PlayerStatus, PlayerServer, Wall, Stone } = require('./../public/js/GameObjects.js');

const vibrantColors = [
    "#FF33FF", // Magenta
    "#33FF57", // Vert vif
    "#33C3FF", // Bleu ciel vif
    "#FF5733", // Orange vif
    "#C70039", // Rose intense
    "#900C3F", // Bordeaux
    "#581845", // Violet sombre
    "#28A745", // Vert émeraude
    "#FF4500", // Rouge orangé
    "#FFD700", // Or
    "#ADFF2F", // Vert jaune
    "#00FF7F", // Vert printemps
    "#00BFFF", // Bleu profond
    "#FFC300", // Jaune vif
    "#1E90FF", // Bleu Dodger
    "#FF69B4", // Rose vif
    "#8A2BE2", // Bleu violet
    "#DA70D6", // Orchidée
    "#7FFF00", // Vert chartreuse
    "#FF5733", // Rouge vif
  ];
let nextPlayerColor = 0;  

const wsClients = [];
const gameObjects = [];
const gamePlayers = new Map();
const gameData = { gameWidth:1400, gameHeight:700 };
let oldTimeStamp;
let bLeft, bRight, bFire;
let objectsCpt = 0;

function init() {
    for (let i = 0; i < 10; i++) {				
        const stone = generateStone(false);
        gameObjects.push(stone);
    }
}

function getObjectId() {
    return objectsCpt++;
}

function generateStone(fromBorder) {
    let stone;
    let width = Math.random()*50 + Stone.minSize;
    let height = Math.random()*50 + Stone.minSize;
    let x, y, vx, vy;
    
    if (fromBorder) {
        const border = Math.floor(Math.random() * 4);
        if (border == 0) { // left
            x = -width + 2;
            y = Math.random()*gameData.gameHeight;
            vx = Math.random()*1;
            vy = 1-Math.random()*2;
        } else if (border == 1) { // right
            x = gameData.gameWidth - 2;
            y = Math.random()*gameData.gameHeight;
            vx = -Math.random()*1;
            vy = 1-Math.random()*2;
        } else if (border == 2) { // top
            x = Math.random()*gameData.gameWidth;
            y = -height + 2;
            vx = 1-Math.random()*2;
            vy = Math.random()*1;
        } else if (border == 3) { // bottom
            x = Math.random()*gameData.gameWidth;
            y = gameData.gameHeight - 2;
            vx = 1-Math.random()*2;
            vy = -Math.random()*1;
        }
        speed = (Math.random()*100+25);
    } else {
        x = Math.random()*gameData.gameWidth;
        y = Math.random()*gameData.gameHeight, 
        vx = 1-Math.random()*2;
        vy = 1-Math.random()*2;
        speed = Math.random()*10+2;
    }

    return new Stone(getObjectId(), gameData, null,x, y, width, height, vx, vy, speed);
}

/* ****************************************************** *
 *   Gestion des échanges entre client et serveur 
 * ****************************************************** */

const broadCastTo = {
    ONLY_IN_GAME_PLAYERS: 0,
    ALL_PLAYERS: 1
}

function broadCast(json, to) {
    gamePlayers.forEach((playerServer, id) => {
        if (to == broadCastTo.ALL_PLAYERS || playerServer.status == PlayerStatus.IN_GAME) {
            playerServer.wsConnection.send(json); 
        }
    });
}

function onConnectedPlayer(id, wsConnection) {
    //Envoyer au nouveau client les données du jeu
    gameData.text = 'SET GAME DATA';
    wsConnection.send(JSON.stringify(gameData));

    //Créer le joueur à l'état INIT et destroyed
    console.log("New game player id " + id);
 
    const playerServer = new PlayerServer(id, gameData, 0, 0, 0, 
                                          vibrantColors[nextPlayerColor++ % vibrantColors.length],  
                                          PlayerStatus.INIT, wsConnection);
    playerServer.setDestroyed(true); 
    //Stocker ce joueur et la connexion
    wsClients.push({ id, wsConnection, playerServer });
    gameObjects.push(playerServer);
    gamePlayers.set(id, playerServer);
    
    //Partager à tous le nouveau joueur (dont le joueur INIT) 
    let jsonObj = playerServer.toJson();
    jsonObj.text = 'NEW PLAYER';
    broadCast(JSON.stringify(jsonObj), broadCastTo.ALL_PLAYERS);

    //Donner les joueurs existants
    for (let i = 0; i < gameObjects.length; i++) {
        const obj = gameObjects[i];
        if (obj.type == PlayerServer.type && obj != playerServer) {
            let jsonObj = obj.toJson();
            jsonObj.text = 'NEW ' + obj.type.toUpperCase();
            wsConnection.send(JSON.stringify(jsonObj));                    
        }
    }
}

//Appelé quand le client donne son nom
function onSetPlayerName(id, wsConnection, playerName) {
    let playerServer = gamePlayers.get(id);
    playerServer.status = PlayerStatus.WAITING;
    playerServer.name = playerName;
    let jsonObj = playerServer.toJson();
    jsonObj.text = 'UPDATE OBJECT';
    broadCast(JSON.stringify(jsonObj), broadCastTo.ALL_PLAYERS);
}

//Appelé quand le client démarre une partie
function onPlayerInGame(id, wsConnection) {
    //On récupère le joueur qu'on réinitialise (il a déjà pu faire une partie)
    let playerServer = gamePlayers.get(id);

   //Recherche un endroit sans pierres autour
   let trouve = false;
   let x, y, r;
   while (!trouve) {
       x = 50 + Math.random()*gameData.gameWidth - 50;
       y = 50 + Math.random()*gameData.gameWidth - 50;
       r = (Math.random()*360) * Math.PI/360;
       trouve = true;
       for (let i = 0; i < gameObjects.length; i++) {
           let obj = gameObjects[i];
           if (! obj.isDestroyed) {
               if (Math.abs(obj.x - x) < 50 && Math.abs(obj.y - y) < 50) {
                   trouve = false;
                   break;
               }
           }
       }
   }
   
    playerServer.reInit(x, y, r, PlayerStatus.IN_GAME);
    
    //On lui transmet tous les objets, sauf ceux détruits à moins que ça ne soit un joueur
    //comme ça il a toujours la liste des joueurs à jour 
    //NON : on ne lui envoie pas lui-même sinon il sera en doublon
    for (let i = 0; i < gameObjects.length; i++) {
        const obj = gameObjects[i];
        if ((!obj.isDestroyed || obj.type == PlayerServer.type)) { // && obj != playerServer) {
            let jsonObj = obj.toJson();
            jsonObj.text = 'NEW ' + obj.type.toUpperCase();
            wsConnection.send(JSON.stringify(jsonObj));                    
        }
    }

    //Informer tout le monde de ce nouveau joueur (dont lui-même)
    let jsonObj = playerServer.toJson();
    jsonObj.text = 'UPDATE OBJECT';
    jsonObj.message = `${playerServer.name} entre dans le jeu`;
    broadCast(JSON.stringify(jsonObj), broadCastTo.ALL_PLAYERS);
}

function onDeconnectedPlayer(id, wsConnection) {
    gamePlayers.get(id).setDestroyed();
    gamePlayers.get(id).type = 'DELETED';
    gamePlayers.delete(id);
    broadCast(JSON.stringify({text:'PLAYER DELETED', id:id}), broadCastTo.ALL_PLAYERS);
}

function onJsonMessage(id, wsConnection, jsonMessage) {
    //console.log(`New game message ${jsonMessage} from id ${id}`);
    let text = jsonMessage.text; 
    if (text == 'LEFT') {
        gamePlayers.get(id).left = (jsonMessage.value == 'true');
    } else if (text == 'RIGHT') {
        gamePlayers.get(id).right = (jsonMessage.value == 'true');
    } else if (text == 'FIRE'  || text == 'ACCELERATE' || text == 'DEFAULTSPEED' || text == 'RETURN') {
        onPlayerMessageEvent(gamePlayers.get(id), text);
    } else if (text == 'SET PLAYER NAME') {
        onSetPlayerName(id, wsConnection, jsonMessage.playerName);
    } else if (text == 'ENTER IN GAME') {
        onPlayerInGame(id, wsConnection);
    } 
}

function onPlayerMessageEvent(player, eventType) {
    if (eventType == 'FIRE') {
        if (player.nbBulletAlive <= player.maxBullets) {
            let bullet = new Bullet(getObjectId(), gameData, null,
                                 player.x + player.vx * (player.height + Bullet.defaultWidth * 2), 
                                 player.y + player.vy * (player.height + Bullet.defaultWidth * 2), 
                                 player.vx, player.vy, player.color, 
                () => { // on destroyed bullet  
                    player.nbBulletAlive--;
                    let bulletJson = bullet.toJson();
                    bullet.text = 'UPDATE OBJECT';
                    broadCast(JSON.stringify(bulletJson), broadCastTo.ONLY_IN_GAME_PLAYERS);
                });
            let jsonBullet = bullet.toJson();
            jsonBullet.text = 'NEW BULLET';
            broadCast(JSON.stringify(jsonBullet), broadCastTo.ONLY_IN_GAME_PLAYERS); 
            player.nbBulletAlive++;
            bullet.player = player;
            gameObjects.push(bullet);
        }   
    } else if (eventType == 'ACCELERATE') {
        player.speed = PlayerServer.accelerateSpeed;
        let obj1Json = player.toJson();
        obj1Json.text = 'UPDATE OBJECT';
        broadCast(JSON.stringify(obj1Json), broadCastTo.ONLY_IN_GAME_PLAYERS);
    } else if (eventType == 'DEFAULTSPEED') {
        player.speed = PlayerServer.defaultSpeed;
        let obj1Json = player.toJson();
        obj1Json.text = 'UPDATE OBJECT';
        broadCast(JSON.stringify(obj1Json), broadCastTo.ONLY_IN_GAME_PLAYERS);
    } else if (eventType == 'RETURN') {
        player.r += Math.PI;
        player.vy = Math.sin(player.r);
        player.vx = Math.cos(player.r);    
        let obj1Json = player.toJson();
        obj1Json.text = 'UPDATE OBJECT';
        broadCast(JSON.stringify(obj1Json), broadCastTo.ONLY_IN_GAME_PLAYERS);
    }
}

function detectACollision(o1x, o1y, o1x2, o1y2, o2x, o2y, o2x2, o2y2) {
    return o1x <= o2x2 && o1x2 >= o2x && o1y <= o2y2 && o1y2 >= o2y;
} 

function detectCollisions() {

    //Si la collision ne s'est pas renouvellée elle est supprimée 
    for (let i = 0; i < gameObjects.lefgth; i++) {
        let obj = gameObjects[i];
        if (! obj.isDestroyed) {
            obj.collision.newCollision = false;
        }
    }

    for (let i = 0; i < gameObjects.length; i++) {
        let obj1 = gameObjects[i];
        if (obj1.isDestroyed) {
            continue;
        } 
        for (let j = i + 1; j < gameObjects.length; j++) {
            let obj2 = gameObjects[j];
            if (obj2.isDestroyed) {
                continue;
            } 
            //Ordonner les coordonnées des objets
            let coord1 = obj1.getCoordinatesForCollisionDetection();
            let coord2 = obj2.getCoordinatesForCollisionDetection();
            
            if (detectACollision(coord1.x1, coord1.y1, coord1.x2, coord1.y2, coord2.x1, coord2.y1, coord2.x2, coord2.y2)) {
                let messageDeCollision = "";
                //Si la collision n'était pas déjà identifiée et que ça concerne le joueur, on perd une vie 
                if (! obj1.collision.isInColliding(obj2)) {
                    if (!(obj1.type == Bullet.type && obj2.type == Bullet.type)) {
                        let jsonExplosion = {text : 'NEW EXPLOSION', x : (coord2.x1+coord2.x2)/2, y : (coord2.y1+coord2.y2)/2, t : 2};
                        broadCast(JSON.stringify(jsonExplosion), broadCastTo.ONLY_IN_GAME_PLAYERS);                       
                    }
                    let playerCollided, otherCollided;
                    if (obj1.type == PlayerServer.type) {
                        playerCollided = obj1;
                        otherCollided = obj2;
                    } else if (obj2.type == PlayerServer.type) {
                        playerCollided = obj2;
                        otherCollided = obj1;
                    }
                    if (playerCollided) {
                        let bulletCollided;
                        let victimeDe = "";
                        if (otherCollided.type == Stone.type) {
                            victimeDe = "victime d'une pierre";
                            playerCollided.r += Math.PI;
                            playerCollided.vy = Math.sin(playerCollided.r);
                            playerCollided.vx = Math.cos(playerCollided.r);    
                        } else if (otherCollided.type == Bullet.type) {
                            bulletCollided = otherCollided;
                            if (bulletCollided.player != playerCollided) {
                                victimeDe = "victime du tir de " + bulletCollided.player.name;        
                                bulletCollided.player.currentPartyStats.nbShootOk++;        
                            } else {
                                victimeDe = "victime de lui-même";        
                            }
                        } else if (otherCollided.type == PlayerServer.type) {
                            victimeDe = "victime d'un choc avec " + otherCollided.name;
                        }
                        
                        playerCollided.lives--;
                        if (playerCollided.lives > 0) {
                            let etat = (playerCollided.lives == 1 ? "très mal" : (playerCollided.lives == 2 ? "mal" : "touché"));
                            messageDeCollision = `${playerCollided.name} est ${etat}, ${victimeDe}`;
                        } else {
                            messageDeCollision = `Le vaisseau de ${playerCollided.name} a explosé, ${victimeDe}`;
                            playerCollided.status = PlayerStatus.WAITING;
                            playerCollided.setDestroyed();                           
                            if (bulletCollided && bulletCollided.player != playerCollided) {
                                bulletCollided.player.currentPartyStats.nbKilled++;
                            }
                            let jsonPlayerDies = {
                                text : 'PLAYER DIES', id:playerCollided.id, victimeDe:victimeDe, name:playerCollided.name, 
                                x:(coord1.x1+coord1.x2)/2, y:(coord1.y1+coord1.y2)/2, status:playerCollided.status 
                            }; 
                            broadCast(JSON.stringify(jsonPlayerDies), broadCastTo.ALL_PLAYERS);
                            //Gestion des statistiques
                            playerCollided.endParty();
                            gamePlayers.forEach((player, key) => {
                                let jsonStats = player.totalPartiesStats.toJson();
                                jsonStats.text = "TOTAL STATS PLAYER";
                                jsonStats.id = player.id;
                                playerCollided.wsConnection.send(JSON.stringify(jsonStats));
                            });
                            let jsonStats = playerCollided.currentPartyStats.toJson();
                            jsonStats.text = "CURRENT STATS PLAYER";
                            playerCollided.wsConnection.send(JSON.stringify(jsonStats));
                        }
                    } 
                }

                obj1.collision.setColliding(true, obj2);
                obj2.collision.setColliding(true, obj1);

                if ((obj1.type == Bullet.type || obj2.type == Bullet.type)
                      && (obj1.type == Stone.type || obj2.type == Stone.type)) {
                    let bullet, stone;
                    if (obj1.type == Bullet.type) {
                        bullet = obj1;
                        stone = obj2;
                    } else {
                        bullet = obj2;
                        stone = obj1;
                    }
                    //let jsonExplosion = {text : 'NEW EXPLOSION', x : (coord2.x1+coord2.x2)/2, y : (coord2.y1+coord2.y2)/2, t : 2};
                    //broadCast(JSON.stringify(jsonExplosion), broadCastTo.ONLY_IN_GAME_PLAYERS);
                    bullet.setDestroyed();
                    stone.lives--;
                    bullet.player.currentPartyStats.nbShootOk++;

                    if (stone.lives <= 0) {
                        messageDeCollision = `${bullet.player.name} a cassé une pierre`;
                        if (stone.width <= Stone.minSize) {
                            stone.setDestroyed(true);
                            if (bullet.player.lives < PlayerServer.defaultLives) {
                                bullet.player.lives++;
                            }
                            messageDeCollision += ` et a gagné une vie`;
                        } else {
                            stone.width = Math.max(stone.width/2, Stone.minSize);
                            stone.height = Math.max(stone.height/2, Stone.minSize);
                            stone.lives = 2;
                            let s = new Stone(getObjectId(), gameData, null,
                                         stone.x + stone.width, stone.y + stone.width, stone.width, stone.height,
                                         -stone.vx, -stone.vy, stone.speed);
                            let objJson = s.toJson();
                            objJson.text = 'NEW STONE';
                            broadCast(JSON.stringify(objJson), broadCastTo.ONLY_IN_GAME_PLAYERS);
                            gameObjects.push(s);
                            if (stone.width > Stone.minSize) {
                                let s = new Stone(getObjectId(), gameData, null,
                                stone.x - stone.width, stone.y - stone.width, stone.width, stone.height,
                                   (stone.vx-stone.vx)/2, (stone.vy-stone.vy)/2, stone.speed);
                                let objJson = s.toJson();
                                objJson.text = 'NEW STONE';
                                broadCast(JSON.stringify(objJson), broadCastTo.ONLY_IN_GAME_PLAYERS);
                                gameObjects.push(s);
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
                    speed = -speed/2;
                }
                
                let impulse = speed / (obj1.mass + obj2.mass);
                if (obj1.type != PlayerServer.type) {
                    obj1.vx -= (impulse * obj2.mass * vCollisionNorm.x) / obj1.speed;
                    obj1.vy -= (impulse * obj2.mass * vCollisionNorm.y) / obj1.speed;
                } 
                if (obj2.type != PlayerServer.type) {
                    obj2.vx += (impulse * obj1.mass * vCollisionNorm.x / obj2.speed);
                    obj2.vy += (impulse * obj1.mass * vCollisionNorm.y) / obj2.speed;
                } 
                let obj1Json = obj1.toJson();
                obj1Json.text = 'UPDATE OBJECT';
                obj1Json.message = messageDeCollision;
                broadCast(JSON.stringify(obj1Json), broadCastTo.ONLY_IN_GAME_PLAYERS);

                let obj2Json = obj2.toJson();
                obj2Json.text = 'UPDATE OBJECT';
                broadCast(JSON.stringify(obj2Json), broadCastTo.ONLY_IN_GAME_PLAYERS);
            }
        }
    }

    //Si la collision ne s'est pas renouvellée elle est supprimée 
    for (let i = 0; i < gameObjects.length; i++) {
        let obj = gameObjects[i];
        if (!obj.isDestroyed && obj.collision.isColliding && !obj.collision.newCollision) {
            obj.collision.setColliding(false);
        }
    }

}

// Fonction à exécuter à chaque cycle d'animation
let refresh = 0;
function gameLoop() {
    if (oldTimeStamp == null) {
        oldTimeStamp = new Date().getTime();
    }
    const timeStamp = new Date().getTime();
    const secondsPassed = (timeStamp - oldTimeStamp) / 1000;
    oldTimeStamp = timeStamp;
    refresh++;
    for (let i = 0; i < gameObjects.length; i++) {
        let obj = gameObjects[i];
        if (!obj.isDestroyed) {
            obj.update(secondsPassed, timeStamp);
            //Le joueur est rafraichit plus régulièrement
            if (obj.type == PlayerServer.type && (obj.left || obj.right || obj.fire || refresh > 20)) {
                let objJson = obj.toJson();
                objJson.text = 'UPDATE OBJECT';
                broadCast(JSON.stringify(objJson), broadCastTo.ONLY_IN_GAME_PLAYERS);
            }
        }
    }
    if (refresh > 20) {
        refresh = 0;
    }
    detectCollisions();
    if (Math.random() * 100 < 1) {
        const stone = generateStone(true);
        let objJson = stone.toJson();
        objJson.text = 'NEW STONE';
        broadCast(JSON.stringify(objJson), broadCastTo.ONLY_IN_GAME_PLAYERS);
        gameObjects.push(stone);
    }

    // Relance l'animation après un court délai
    setTimeout(gameLoop, 1000/80);  // ~60 FPS
}
  
module.exports = { init, onConnectedPlayer, onDeconnectedPlayer, onJsonMessage, gameLoop }