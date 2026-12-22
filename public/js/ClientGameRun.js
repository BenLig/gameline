let stoneImg;

let secondsPassed = 0;
let oldTimeStamp = 0;
let bLeft, bRight, bFire, mvtButtons;
let explode, explodeBullets, explosions = [];
// Affiche les aides des commandes pendant les dix premières secondes de jeu.
let gameStartLabelsUntil = 0;
// Après une mort, le joueur observe la partie jusqu'à son action pour voir les scores.
let waitingForDeathAction = false;
let deathExitReason;
let deathActionAvailableAt = 0;
var shake = new Shake();
let messages = [];
// Les coordonnées sont repositionnées si elles sortent de l'écran par la classe WrapCoord
// celles du joueur est "noWrapCoord" car c'est le serveur qui les gère et qui prévient le client 
// afin d'être parfaitement synchronisé et bien gérer le repositionnement de la translation
// par contre pour les autres objets, c'est le client qui les gère
let wrapCoord;
let noWrapCoord = new NoWrapCoord();

const imageCoeur = new Image();
imageCoeur.src = '/img/coeur.png';
let windowData = { translateX:0, translateY:0, 
                   canvasWidth:null, canvasHeight:null };

//Permet d'avoir un effet d'affichage fluide lorsque le viewport ne restitue
//qu'une partie de la scène de jeu. Mis à jour avec le redimensionnement de l'écran. 
let wrappedOffsets = [ ];

// Redimensionner le canvas en fonction de la taille de l'écran
function resizeCanvas() {
    const largeur = document.documentElement.clientWidth;
    const hauteur = document.documentElement.clientHeight;
    
    canvas.width = largeur; // window.innerWidth;  // Largeur du canvas égale à la largeur de l'écran
    canvas.height = hauteur; //window.innerHeight;  // Hauteur du canvas égale à la hauteur de l'écran
    windowData.canvasWidth = canvas.width;
    windowData.canvasHeight = canvas.height;

    windowData.viewPortWidth = Math.min(windowData.gameWidth, windowData.canvasWidth);
    windowData.viewPortHeight = Math.min(windowData.gameHeight, windowData.canvasHeight);

    //Le jeu peut être plus petit que le canvas
    windowData.needToclearBorder = (windowData.gameWidth < largeur || windowData.gameHeight < hauteur);    
    
    wrappedOffsets = [
        { deltaX: 0,                     deltaY: 0 }, // Position normale
        { deltaX: -windowData.gameWidth, deltaY: 0 }, // Gauche
        { deltaX: windowData.gameWidth,  deltaY: 0 }, // Droite
        { deltaX: 0,                     deltaY: -windowData.gameHeight }, // Haut
        { deltaX: 0,                     deltaY: windowData.gameHeight }, // Bas
        { deltaX: -windowData.gameWidth, deltaY: -windowData.gameHeight }, // Haut-gauche
        { deltaX: windowData.gameWidth,  deltaY: -windowData.gameHeight }, // Haut-droite
        { deltaX: -windowData.gameWidth, deltaY: windowData.gameHeight }, // Bas-gauche
        { deltaX: windowData.gameWidth,  deltaY: windowData.gameHeight } // Bas-droite
    ];

    updateWrappedTranslation();
    updateButtonPosition();
}

function updateButtonPosition() {
    if (windowData.canvasWidth > 500) {
        bLeft.setPosition(20, canvas.height - 75, 110, 70); 
        bRight.setPosition(165, canvas.height - 75, 110, 70); 
        bReturn.setPosition(canvas.width-235, canvas.height - 75, 80, 70); 
        bFire.setPosition(canvas.width-130, canvas.height - 75, 110, 70); 
    } else {
        bLeft.setPosition(5, canvas.height - 75, 75, 70); 
        bRight.setPosition(90, canvas.height - 75, 75, 70); 
        bReturn.setPosition(canvas.width-170, canvas.height - 75, 80, 70); 
        bFire.setPosition(canvas.width-80, canvas.height - 75, 75, 70);     
    }
}

// Lorsque le joueur a été créé sans nom, il est à l'état INIT
// Lorsqu'il a un nom, il peut rentrer à l'état WAIT
// Lorsque le joueur a été créé avec un nom et qu'il démarre une partie, il est à l'état IN_GAME
function setPlayerName(playerName) {
    localPlayer.name = playerName;
    serverComm.sendMessage({ text:"SET PLAYER NAME", playerName:localPlayer.name });
    serverComm.setReconnectionData({id:localPlayer.id, playerName:localPlayer.name });
}

//Appelé quand le joueur souhaite rentrer dans le jeu
function playerWantsToEnterInGame() {
    serverComm.sendMessage({ text:"ENTER IN GAME" });
}

//Appelé qunand le serveur fait rentrer le joueur dans le jeu
//Déclenche l'affichage du jeu
function handleServerMessage_ENTER_IN_GAME(message) {
    //Réinitialise les objets du jeu
    // Réaffiche les commandes au début de chaque entrée en jeu.
    gameStartLabelsUntil = Date.now() + 10000;
    waitingForDeathAction = false;
    deathActionAvailableAt = 0;
    gameObjects.clear();
    localPlayer.updateFromJson(message);
    gameObjects.set(message.id, localPlayer);

    resizeCanvas();
    windowData.translateX = localPlayer.x - windowData.viewPortWidth / 2;
    windowData.translateY = localPlayer.y - windowData.viewPortHeight / 2;
    updateWrappedTranslation(); // méthode permettant d'intégrer la translation dans le dessin
    oldTimeStamp = null;
    basculerEnModeCanvas(true);
    window.requestAnimationFrame(gameLoop);
}

function initGameRun(urlServerComm, portServerComm, pathname) {
    //Connexion au serveur
    serverComm = new ServerComm(urlServerComm, portServerComm, pathname, handleServerMessage);
    serverComm.init();
    
    bLeft = new Button(context, windowData, "#ccccff", "#b3b3ff"); 
    bRight = new Button(context, windowData, "#ccccff", "#b3b3ff"); 
    bReturn = new Button(context, windowData, "#aaccff", "#aab3ff"); 
    bFire = new Button(context, windowData, "#ff8080", "#ff9999"); 
    mvtButtons = [ bLeft, bRight, bReturn, bFire];

    // Appeler la fonction resizeCanvas lors du redimensionnement de la fenêtre
    window.addEventListener("resize", resizeCanvas);
    
    stoneImg = new Image();
    stoneImg.src = "/img/stones.png";

    canvas.width = 500;  // Largeur du canvas égale à la largeur de l'écran
    canvas.height = 500;  // Hauteur du canvas égale à la hauteur de l'écran
 
    for (var i = 0; i < 100; i++) {
        var angle = Math.random() * Math.PI * 2;
        var length = Math.random()*(canvas.width/2) + 5;
        var myx=(canvas.width/2)+Math.sin(angle)*length;
        var myy=(canvas.height/2)-Math.cos(angle)*length;
        drawArrow(context,myx,myy,myx+length/6*Math.sin(angle),myy-length/6*Math.cos(angle),length/30,length/30,'#c0392b');
    }

    explode = new Image();
    explode.src = canvas.toDataURL("image/png");
    context.clearRect(0, 0, canvas.width, canvas.height);

    for (var i = 0;i < 400; i++) {
        var angle = Math.random() * Math.PI * 2;
        var length = Math.random() * (canvas.width / 2);
        length = length - length / 6;
        var myx= (canvas.width/2) + Math.sin(angle) * length;
        var myy= (canvas.height/2) - Math.cos(angle) * length;
        drawArrow(context,myx,myy,myx+length/6*Math.sin(angle),myy-length/6*Math.cos(angle),length/(30+Math.random()*20),length/(30+Math.random()*20),
        Math.random() > 0.5 ? '#c039ff' : '#ff39ff');
    }
    explodeBullets = new Image();
    explodeBullets.src = canvas.toDataURL("image/png");

    canvas.addEventListener('touchstart', handleTouchStart, false);
    //canvas.addEventListener('touchmove', handleTouchMove, false);
    canvas.addEventListener('touchend', handleTouchEnd, false);
    //localPlayer = new Player(windowData, context, 250, 50, 0, '#1111FF', callBackPlayerOutOfBounds);

    document.addEventListener('keydown', function(event) {
        if (waitingForDeathAction) {
            // Une touche déjà maintenue à la mort ne doit pas valider le récapitulatif.
            event.preventDefault();
            if (event.repeat) return;
            showDeathScoreSummary();
            return;
        }
        if (mode != Modes.JEU) return;

        // Vérifiez si la touche pressée est la flèche gauche (keyCode 37) ou la flèche droite (keyCode 39)
        if (event.key === "ArrowLeft") {
            bLeft.isPressed = true;
            let mvt = { text:"LEFT", value:"true" };
            serverComm.sendMessage(mvt);
            localPlayer.left = true;						
        }
        else if (event.key === "ArrowRight") {
            bRight.isPressed = true;
            let mvt = { text:"RIGHT", value:"true" };
            serverComm.sendMessage(mvt);						
            localPlayer.right = true;
        } else if (event.key == "ArrowUp") {
            updateClientPlayerReturnState(true);
        } else if (event.key === " ") {
            if (! bFire.isPressed) {
                bFire.isPressed = true;
                updateClientPlayerFireState(true);
                //let mvt = { text:"FIRE", value:"true" };
                //serverComm.sendMessage(mvt)			
            }
        }
    });
    document.addEventListener('pointerdown', function() {
        if (waitingForDeathAction) {
            showDeathScoreSummary();
        }
    });
    document.addEventListener('keyup', function(event) {
        if (waitingForDeathAction) return;
        if (mode != Modes.JEU) return;

        // Vérifiez si la touche pressée est la flèche gauche (keyCode 37) ou la flèche droite (keyCode 39)
        if (event.key === "ArrowLeft") {
            bLeft.isPressed = false;
            let mvt = { text:"LEFT", value:"false" };
            serverComm.sendMessage(mvt);
            localPlayer.left = false;
        } else if (event.key === "ArrowRight") {
            bRight.isPressed = false;
            let mvt = { text:"RIGHT", value:"false" };
            serverComm.sendMessage(mvt);
            localPlayer.right = false;
        } else if (event.key == "ArrowUp") {
            updateClientPlayerReturnState(false);
        } else if (event.key === " ") {
            bFire.wasPressed = bFire.isPressed;
            bFire.isPressed = false;
            updateClientPlayerFireState(false);
        } else if (event.key === "Escape") {
            let mvt = { text:"EXIT GAME" };
            serverComm.sendMessage(mvt);
        }
    });

    resizeCanvas();
    context.clearRect(0, 0, canvas.width, canvas.height);
    updateButtonPosition();
}

function updateClientPlayerFireState(isFire) {
    localPlayer.wasFire = localPlayer.fire;
    localPlayer.fire = isFire;
}

function updateClientPlayerReturnState(isReturn) {
    localPlayer.wasReturn = localPlayer.return;
    localPlayer.return = isReturn;
}

function showDeathScoreSummary() {
    // Ignore les actions trop précoces et ne quitte l'observation qu'après le délai.
    if (!waitingForDeathAction || mode != Modes.JEU || Date.now() < deathActionAvailableAt) return;

    waitingForDeathAction = false;
    context.setTransform(1, 0, 0, 1, 0, 0);
    localPlayer.status = PlayerStatus.WAITING;
    basculerEnModeFinDuJeu(true, deathExitReason);
}

function handleTouchStart(event) {
    event.preventDefault();
    if (waitingForDeathAction) {
        // Pendant l'attente, les contrôles tactiles ne pilotent plus le vaisseau.
        showDeathScoreSummary();
        return;
    }
    if (mode != Modes.JEU) return;

    for (let iEvt = 0; iEvt < event.touches.length; iEvt++) {
        let movedX = event.targetTouches[iEvt].pageX;
        let movedY = event.targetTouches[iEvt].pageY;
        for (let i = 0; i < mvtButtons.length; i++) {
            let mvtBt = mvtButtons[i];
            if (mvtBt.contains(movedX, movedY)) {
                if (mvtBt == bLeft) {
                    let mvt = { text:"LEFT", value:"true" };
                    serverComm.sendMessage(mvt);
                    localPlayer.left = true;					
                } else if (mvtBt == bRight) {
                    let mvt = { text:"RIGHT", value:"true" };
                    serverComm.sendMessage(mvt);
                    localPlayer.right = true;						
                } else if (mvtBt == bFire) {
                    updateClientPlayerFireState(true);						
                } else if (mvtBt == bReturn) {
                    updateClientPlayerReturnState(true);
                }
                mvtBt.isPressed = true;
                mvtBt.event = event.targetTouches[iEvt].identifier;
            }
        }
        if (localPlayer.left && localPlayer.right) {
            let mvt = { text:"EXIT GAME" };
            serverComm.sendMessage(mvt);
        }
    }
}

//Appelé par l'objet Player en cas de tir ou d'accélération
function onPlayerEvent(player, eventType) {
    let msg = { text:eventType, value:"true" };
    serverComm.sendMessage(msg);
}

function handleTouchEnd(event) {
    event.preventDefault();
    for (let iEvt = 0; iEvt < event.changedTouches.length; iEvt++) {
        for (let i = 0; i < mvtButtons.length; i++) {
            let mvtBt = mvtButtons[i];
            if (mvtBt.event == event.changedTouches[iEvt].identifier) {
                mvtBt.isPressed = false;
                mvtBt.wasPressed = false;
                mvtBt.event = null;
                if (mvtBt == bLeft) {
                    let mvt = { text:"LEFT", value:"false" };
                    serverComm.sendMessage(mvt);
                    localPlayer.left = false;						
                } else if (mvtBt == bRight) {
                    let mvt = { text:"RIGHT", value:"false" };
                    serverComm.sendMessage(mvt);
                    localPlayer.right = false;						
                } else if (mvtBt == bFire) {
                    updateClientPlayerFireState(false);
                } else if (mvtBt == bReturn) {
                    updateClientPlayerReturnState(false);
                }
            }	
        }
    }
}

function drawWrappedObject(obj) {
    wrappedOffsets.forEach((wrap) => {
        const drawX = obj.x + wrap.x;
        const drawY = obj.y + wrap.y;
    
        if (
          drawX + obj.width >= 0 &&
          drawX /*- obj.width*/ <= windowData.viewPortWidth &&
          drawY + obj.height >= 0 &&
          drawY /*- obj.height*/ <= windowData.viewPortHeight
        ) {
          obj.draw(wrap);
        }
    });
}

function draw(secondsPassed, timeStamp){
    context.fillStyle = "#EEEEEE";
    context.fillRect(0, 0, windowData.gameWidth, windowData.gameHeight);
    //context.strokeStyle = "#999999";
    //context.lineWidth=5;
    //context.strokeRect(0, 0, windowData.gameWidth, windowData.gameHeight);
    //Le jeu peut être plus petit que le canvas
    if (windowData.needToclearBorder) {    
        context.clearRect(0, windowData.gameHeight, canvas.width, canvas.height);
        context.clearRect(windowData.gameWidth, 0, canvas.width, canvas.height);
    }

    /*context.font = "10px Verdana";
    context.fillStyle = "green";
    context.fillText(`${windowData.canvasWidth} - ${canvas.width} - ${windowData.translateX}`, 250 + windowData.translateX, 150 + windowData.translateY);
    context.fillText(`${windowData.canvasHeight} - ${canvas.height} - ${windowData.translateY}`, 250 + windowData.translateX, 170 + windowData.translateY);*/

    for(var e=0;e<explosions.length;e++) {
        drawWrappedObject(explosions[e]);
    }

    gameObjects.forEach(obj => {
        if (!obj.isDestroyed) {
            drawWrappedObject(obj);
        }
    });

    context.globalAlpha = 0.5;
    for (let i = 0; i < mvtButtons.length; i++) {
        mvtButtons[i].draw();
    }
    // Superpose brièvement le libellé de chaque commande sur son bouton.
    if (Date.now() < gameStartLabelsUntil) {
        context.globalAlpha = 1;
        context.save();
        context.fillStyle = "#111111";
        context.font = "11px Verdana";
        context.textAlign = "center";
        context.textBaseline = "middle";
        [
            { button: bLeft, lines: ["Tourne à", "gauche"] },
            { button: bRight, lines: ["Tourne à", "droite"] },
            { button: bReturn, lines: ["Demi-tour/", "Accélère"] },
            { button: bFire, lines: ["Tir"] }
        ].forEach(({ button, lines }) => {
            const lineHeight = 14;
            const firstLineY = button.y + button.height / 2 - (lines.length - 1) * lineHeight / 2;
            lines.forEach((line, index) => {
                context.fillText(line, button.x + button.width / 2, firstLineY + index * lineHeight, button.width - 6);
            });
        });
        context.restore();
    }

    //Restituer les coeurs (1 coeur = 2 vies, 1/2 coeur = 1/2 vie) les coeurs restans sont en transparence
    context.globalAlpha = 1;
    let halfPlayerLives = Math.floor(localPlayer.lives/2);
    for (let i = 0; i < Player.halfDefaultLives; i++) {
        if (i < halfPlayerLives) {
            context.drawImage(imageCoeur, 10+10*i, 10, 10, 10);
        } else if (i >= halfPlayerLives) {
            context.globalAlpha = 0.25;
            context.drawImage(imageCoeur, 10+10*i, 10, 10, 10);        
        }
    }

    //Demi coeur si besoin
    context.globalAlpha = 1;
    if (localPlayer.lives % 2 != 0) {
        context.drawImage(imageCoeur, 0, 0, imageCoeur.width/2+2, imageCoeur.height, 10+10*halfPlayerLives, 10, 5, 10);
        context.globalAlpha = 0.25;
        context.drawImage(imageCoeur, imageCoeur.width/2+2, 0, imageCoeur.width/2+2, imageCoeur.height, 15+10*halfPlayerLives, 10, 5, 10);
        context.globalAlpha = 1;
    }
    
    //Score
    context.font = "12px Verdana";
    context.fillStyle = "black";
    let message1 = `- score : ${localPlayer.score}${localPlayer.bonus ? (localPlayer.bonus == Player.TypeBonus.INVISIBLE ? " - invisibilité" : " - super canon") : ""}`;
    let message2 = '';
    if (gameParam.endOfParty != GameParam.EndOfParty.NONE) {
        if (gameParam.isPartyTimeLimited()) {
            message2 = ` - ${Math.floor((localPlayer.currentPartyStats.playingTimeInMS/1000)/60)}m ${Math.floor((localPlayer.currentPartyStats.playingTimeInMS/1000) % 60)}s`;
        } else if (gameParam.isPartyScoreLimited()) {
            message2 = ` - score max : ${localPlayer.partyMaxScore}`;
        } else {
            message2 = ` - nb. joueurs : ${localPlayer.nbPlayers}`;
        }
    }
    context.fillText(`${message1}${message2}` , 65, 19);

    //Messages
    messages.forEach((m, i) => m.draw(secondsPassed, 15, 40+i*12));
    messages = messages.filter(m => m.activated);

    //Faire évoluer et ne garder que les explosions en cours
    explosions = explosions.filter(explosion => { 
        explosion.update(secondsPassed); 
        return explosion.t <= explosion.size;
    });

}

//Pré calcule la translation réelle à appliquer lors du dessin
function updateWrappedTranslation() {
    wrappedOffsets.forEach((wrap) => {
        wrap.x = - windowData.translateX + wrap.deltaX;
        wrap.y = - windowData.translateY + wrap.deltaY;
    });
}

function updateTranslation() {
    // Gestion du "wrap-around" des coordonnées
   //console.log("x : " + player.x);
  
   const margin = 150;
   if (localPlayer.x - windowData.translateX > windowData.viewPortWidth - margin) {
       windowData.translateX = localPlayer.x - (windowData.viewPortWidth - margin);
       updateWrappedTranslation();
   } else if (localPlayer.x - windowData.translateX < margin) {
       windowData.translateX = localPlayer.x - margin;
       updateWrappedTranslation();
   }

   if (localPlayer.y - windowData.translateY > windowData.viewPortHeight - margin) {
       windowData.translateY = localPlayer.y - (windowData.viewPortHeight - margin);
       updateWrappedTranslation();
   } else if (localPlayer.y - windowData.translateY < margin) {
       windowData.translateY = localPlayer.y - margin;
       updateWrappedTranslation();
   }
   
   //console.log("x : " + player.x);
   //console.log("Translate X : " + windowData.translateX);
}

function gameLoop(timeStamp) {
    if (localPlayer != null) {
        if (shake.activated) {
            let transXY = shake.translate();
            context.setTransform(1, 0, 0, 1, 0, 0);
            context.translate(-transXY.x,-transXY.y);
        }

        // Calculate the number of seconds passed since the last frame
        if (oldTimeStamp == null) {
            oldTimeStamp = timeStamp;
        }
        secondsPassed = (timeStamp - oldTimeStamp) / 1000;
        oldTimeStamp = timeStamp;
        gameObjects.forEach(obj => {
            if (!obj.isDestroyed) {
                obj.collision.newCollision = false;
                if (obj == localPlayer) {
                    obj.update(secondsPassed, noWrapCoord);
                } else {
                    obj.update(secondsPassed, wrapCoord);
                }
            }
        });
        updateTranslation();
        draw(secondsPassed, timeStamp);
    }
    if (mode == Modes.JEU) {
        window.requestAnimationFrame(gameLoop);
    }
}

/* ******************************************************* */
/*  Traitement des messages du serveur
/* ******************************************************* */

function handleServerMessage_PLAYER_DELETED(message) {
    console.log("player deleted " + message.id);
    gameObjects.delete(message.id);
    //Si c'est le joueur local, alors on supprime l'objet localPlayer et on retourne à l'accueil
    //Cela veut dire qu'il y a eu un reboot du serveur et qu'il doit se reconnecter avec ce client
    if (localPlayer != null && localPlayer.id == message.id) { 
        console.log("local player to null ");
        localPlayer = null;
        basculerEnModeAccueil(true);
    }
}

function handleServerMessage_NEW_PLAYER(message) {
    let isForLocalPlayer = (message.id == serverComm.id); 
    let p = new PlayerClient(context, message, isForLocalPlayer);
    if (isForLocalPlayer) {
        if (localPlayer == null) { 
            //Le joueur local débute pour la 1ère fois
            localPlayer = p;
            localPlayer.setOnPlayerEvent(onPlayerEvent); // on lui attribue un callback pour gérer ses évènements
        } else  {
            //Le joueur local redébute son jeu suite à une déconnexion, on reprend l'objet initial
            localPlayer.updateFromJson(message);
            p = localPlayer;
        }
        //Centrer le joueur
        resizeCanvas();
        windowData.translateX = localPlayer.x - windowData.viewPortWidth / 2;
        windowData.translateY = localPlayer.y - windowData.viewPortHeight / 2;
        updateWrappedTranslation();
    }
    gameObjects.set(p.id, p);
    if (localPlayer == null || localPlayer.status != PlayerStatus.IN_GAME) {
        gameDataRefreshed();
    } else {
        messages.push(new Message(`Arrivée du joueur ${p.name}`));
    }
}

function handleServerMessage_NEW_BULLET(message) {
    let bullet = new Bullet(message.id, context, message.x, message.y, message.vx, message.vy, message.color, null, message.speed);
    gameObjects.set(bullet.id, bullet);
}

function handleServerMessage_NEW_ALIEN(message) {
    let alien = new Alien(message.id, context, message.x, message.y, message.vx, message.vy, message.radius, message.innerRadius, message.speed, message.nbBranches, message.timeToFire);
    gameObjects.set(alien.id, alien);
}
function handleServerMessage_NEW_STONE(message) {
    let stone = new Stone(message.id, context, message.x, message.y, message.width, message.height, message.vx, message.vy, message.speed);					
    gameObjects.set(stone.id, stone);
}
function handleServerMessage_NEW_EXPLOSION(message) {
    explosions.push(new Explosion(message.x,message.y,25, (message.t == 1 ? explode : explodeBullets), 450, Math.random()*200+(canvas.height/2)-100, context));
    //On ne garde que les joueurs même s'ils sont destoryed
    if (gameObjects.has(message.idOfDestroyedObj) && !gameObjects.get(message.idOfDestroyedObj).type == Player.type) { 
        gameObjects.delete(message.idOfDestroyedObj);
    }
}
function handleServerMessage_SET_GAME_DATA(message) {
    windowData.gameWidth = message.gameWidth;
    windowData.gameHeight = message.gameHeight;
    wrapCoord = new WrapCoord(windowData.gameWidth, windowData.gameHeight);
    gameParam = new GameParam().updateFromJson(message.gameParam); 
    gameDataRefreshed();
}

// Le serveur demande au joueur de sortir du jeu
// soit à l'initiative du joueur soit pour une autre raison
function handleServerMessage_EXIT_GAME(message) {
    let obj = gameObjects.get(message.id);
    if (obj) {
        obj.updateFromJson(message);
        if (mode != Modes.JEU) gameDataRefreshed();
        if (obj == localPlayer) { 
            drawExitGame("Partie terminée !", 2000);
            setTimeout(() => {
                // Sortie non liée à une explosion (ex : escape, fin de partie, fermeture de la salle, ...), 
                // on ne bascule en mode fin du jeu que si on était en jeu dedans
                if (mode == Modes.JEU) {
                    basculerEnModeFinDuJeu(true, obj.codeExitReason);
                }
            }, 2000);
        }
    }
}

function handleServerMessage_PLAYER_DIES(message) {
    let sizeExplosion = canvas.height/2;
    for (let n = -100; n < 100; n+=20) {
        for (let m = -100; m < 100; m+=20) {
            explosions.push(new Explosion(message.x+n*2,message.y,-50, explode, 300, sizeExplosion, context));
            explosions.push(new Explosion(message.x,message.y+m*2,-50, explode, 300, sizeExplosion, context));
        }
    }

    let obj = gameObjects.get(message.id);
    if (obj != null) {
        obj.lives = 0; 
        obj.isDestroyed = true;
        obj.status = message.status;
        if (localPlayer != null && localPlayer.status != PlayerStatus.IN_GAME) {
            gameDataRefreshed();
        }    
        if (obj == localPlayer) {
            messages.push(new Message(`Ton vaisseau a explosé ${message.victimeDe}`));
            shake.init();
            // Reprend l'animation de fin, puis neutralise toute commande encore maintenue.
            drawExitGame("Partie terminée !", 2000);
            bLeft.isPressed = false;
            bRight.isPressed = false;
            bReturn.isPressed = false;
            bFire.isPressed = false;
            localPlayer.left = false;
            localPlayer.right = false;
            localPlayer.return = false;
            localPlayer.fire = false;
            localPlayer.wasFire = false;
            deathExitReason = message.codeExitReason;
            waitingForDeathAction = true;
            deathActionAvailableAt = Date.now() + 2000;
        } 
    }
}

function handleServerMessage_UPDATE_OBJECT(message) {
    let obj = gameObjects.get(message.id);
    if (obj != null) { 
        obj.updateFromJson(message);
        if (obj == localPlayer) {
            //Gère la translation de l'écran si le joueur sort des limites du jeu
            if (localPlayer.appearLeft) { 
                windowData.translateX -= windowData.gameWidth;
                updateWrappedTranslation();
            } else if (localPlayer.appearRight) {
                windowData.translateX += windowData.gameWidth;
                updateWrappedTranslation();
            }
            if (localPlayer.appearTop) {
                windowData.translateY -= windowData.gameHeight;
                updateWrappedTranslation();
            } else if (localPlayer.appearBottom) {
                windowData.translateY += windowData.gameHeight;
                updateWrappedTranslation();
            }
        } else if (obj.type != Player.type && obj.isDestroyed) {
            gameObjects.delete(obj.id);
        }
        if (message.message) {
            messages.push(new Message(message.message))
        }
    }
    if (localPlayer != null && localPlayer.status != PlayerStatus.IN_GAME) {
        gameDataRefreshed();
    }
}

const functionHandelServerMessage = {
  'PLAYER DELETED': handleServerMessage_PLAYER_DELETED,
  'NEW PLAYER': handleServerMessage_NEW_PLAYER,
  'NEW BULLET': handleServerMessage_NEW_BULLET,
  'NEW ALIEN': handleServerMessage_NEW_ALIEN,
  'NEW STONE': handleServerMessage_NEW_STONE,
  'NEW EXPLOSION': handleServerMessage_NEW_EXPLOSION,
  'SET GAME DATA': handleServerMessage_SET_GAME_DATA,
  'UPDATE OBJECT': handleServerMessage_UPDATE_OBJECT,
  'PLAYER DIES':  handleServerMessage_PLAYER_DIES,
  'ENTER IN GAME' : handleServerMessage_ENTER_IN_GAME,
  'EXIT GAME':  handleServerMessage_EXIT_GAME  
}

function handleServerMessage(message) {
    const func = functionHandelServerMessage[message.text];
    if (func) { 
        func(message); 
    } else {
        console.log(`Message non reconnu ${message}`); 
    }
}
