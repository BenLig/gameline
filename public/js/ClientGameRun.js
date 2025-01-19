let stoneImg;

let secondsPassed = 0;
let oldTimeStamp = 0;
let bLeft, bRight, bFire, mvtButtons;
let explode, explodeBullets, explosions = [];
var shake = new Shake();
let messages = [];

const imageCoeur = new Image();
imageCoeur.src = 'img/coeur.png';
let windowData = { translateX:0, translateY:0, 
                   canvasWidth:null, canvasHeight:null };

// Redimensionner le canvas en fonction de la taille de l'écran
function resizeCanvas() {
    const largeur = document.documentElement.clientWidth;
    const hauteur = document.documentElement.clientHeight;
    
    canvas.width = largeur; // window.innerWidth;  // Largeur du canvas égale à la largeur de l'écran
    canvas.height = hauteur; //window.innerHeight;  // Hauteur du canvas égale à la hauteur de l'écran
    windowData.canvasWidth = canvas.width;
    windowData.canvasHeight = canvas.height;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.translate(-windowData.translateX,-windowData.translateY);
    updateButtonPosition();
}

function updateButtonPosition() {
    bLeft.setPosition(20, canvas.height - 75, 100, 70); 
    bReturn.setPosition(130, canvas.height - 75, 45, 70); 
    bRight.setPosition(185, canvas.height - 75, 100, 70); 
    bFire.setPosition(canvas.width-130, canvas.height - 75, 90, 70); 
}

// Lorsque le joueur a été créé sans nom, il est à l'état INIT
// Lorsqu'il a un nom, il peut rentrer à l'état WAIT
// Lorsque le joueur a été créé avec un nom, il est à l'état IN_GAME
function setPlayerName(playerName) {
    localPlayer.name = playerName;
    serverComm.sendMessage({ text:"SET PLAYER NAME", playerName:localPlayer.name });
}

function enterInGame() {
    //Réinitialise les objets du jeu
    gameObjects = [ ];
    serverComm.sendMessage({ text:"ENTER IN GAME" });
    windowData.translateX = 0;
    windowData.translateY = 0;
    resizeCanvas();
    //oldTimeStamp = null;new Date().getTime();
    oldTimeStamp = null;
    window.requestAnimationFrame(gameLoop);
}

function initGameRun() {
    //Connexion au serveur
    serverComm = new ServerComm(handleServerMessage);
    serverComm.init();
    
    bLeft = new Button(context, windowData, "#ccccff", "#b3b3ff"); 
    bRight = new Button(context, windowData, "#ccccff", "#b3b3ff"); 
    bReturn = new Button(context, windowData, "#aaccff", "#aab3ff"); 
    bFire = new Button(context, windowData, "#ff8080", "#ff9999"); 
    mvtButtons = [ bLeft, bRight, bReturn, bFire];

    // Appeler la fonction resizeCanvas lors du redimensionnement de la fenêtre
    window.addEventListener("resize", resizeCanvas);
    
    stoneImg = new Image();
    stoneImg.src = "img/stones.png";

    canvas.width = 500;  // Largeur du canvas égale à la largeur de l'écran
    canvas.height = 500;  // Hauteur du canvas égale à la hauteur de l'écran
 
    for (var i = 0;i<100;i++) {
        var angle = Math.random()*Math.PI*2;
        var length = Math.random()*(canvas.width/2) + 5;
        var myx=(canvas.width/2)+Math.sin(angle)*length;
        var myy=(canvas.height/2)-Math.cos(angle)*length;
        drawArrow(context,myx,myy,myx+length/6*Math.sin(angle),myy-length/6*Math.cos(angle),length/30,length/30,'#c0392b');
    }

    explode = new Image();
    explode.src = canvas.toDataURL("image/png");
    context.clearRect(0, 0, canvas.width, canvas.height);

    for (var i = 0;i<400;i++) {
        var angle = Math.random()*Math.PI*2;
        var length = Math.random()*(canvas.width/2);
        length = length - length/6;
        var myx=(canvas.width/2)+Math.sin(angle)*length;
        var myy=(canvas.height/2)-Math.cos(angle)*length;
        drawArrow(context,myx,myy,myx+length/6*Math.sin(angle),myy-length/6*Math.cos(angle),length/(30+Math.random()*20),length/(30+Math.random()*20),
        Math.random() > 0.5 ? '#c039ff' : '#ff39ff');
    }
    explodeBullets = new Image();
    explodeBullets.src = canvas.toDataURL("image/png");

    resizeCanvas();
    context.clearRect(0, 0, canvas.width, canvas.height);
    canvas.addEventListener('touchstart', handleTouchStart, false);
    //canvas.addEventListener('touchmove', handleTouchMove, false);
    canvas.addEventListener('touchend', handleTouchEnd, false);
    //localPlayer = new Player(windowData, context, 250, 50, 0, '#1111FF', callBackPlayerOutOfBounds);

    document.addEventListener('keydown', function(event) {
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
    document.addEventListener('keyup', function(event) {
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
        } else if (event.key == "ArrawUp") {
            updateClientPlayerReturnState(false);
        } else if (event.key === " ") {
            bFire.wasPressed = bFire.isPressed;
            bFire.isPressed = false;
            updateClientPlayerFireState(false);
            //let mvt = { text:"FIRE", value:"false" };
            //serverComm.sendMessage(mvt)			
        }
    });

    resizeCanvas();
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

function handleTouchStart(event) {
    event.preventDefault();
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

function draw(secondsPassed, timeStamp){
    context.fillStyle = "#EEEEEE";
    context.fillRect(0, 0, windowData.gameWidth, windowData.gameHeight);
    context.strokeStyle = "#999999";
    context.lineWidth=5;
    context.strokeRect(0, 0, windowData.gameWidth, windowData.gameHeight);
    //Le jeu peut être plus petit que le canvas
    context.clearRect(0, windowData.gameHeight, canvas.width, canvas.height);
    context.clearRect(windowData.gameWidth, 0, canvas.width, canvas.height);
   
    /*context.font = "10px Verdana";
    context.fillStyle = "green";
    context.fillText(`${windowData.canvasWidth} - ${canvas.width} - ${windowData.translateX}`, 250 + windowData.translateX, 150 + windowData.translateY);
    context.fillText(`${windowData.canvasHeight} - ${canvas.height} - ${windowData.translateY}`, 250 + windowData.translateX, 170 + windowData.translateY);*/

    if (localPlayer.x - windowData.translateX > windowData.canvasWidth - 100 
            && windowData.translateX + windowData.canvasWidth < windowData.gameWidth) {
        windowData.translateX += 2;
        context.translate(-2,0);
    } else if (localPlayer.x - windowData.translateX < 100 
            && windowData.translateX > 0) {
        windowData.translateX -= 2;
        context.translate(+2,0);
    }

    if (localPlayer.y - windowData.translateY > windowData.canvasHeight - 100 
            && windowData.translateY + windowData.canvasHeight < windowData.gameHeight) {
        windowData.translateY += 2;
        context.translate(0, -2);
    } else if (localPlayer.y - windowData.translateY < 100 
            && windowData.translateY > 0) {
        windowData.translateY -= 2;
        context.translate(0, +2);
    }
    
    for(var e=0;e<explosions.length;e++) {
        let exp = explosions[e];
        if (exp.type == 1) {
            myimg = explode;
        } else {
            myimg = explodeBullets;
        }
        context.globalAlpha =1-(exp.t/exp.size);
        context.drawImage(myimg,
            exp.x-exp.t/2,
            exp.y-exp.t/2,
            exp.t,
            exp.t);
        context.globalAlpha=1;
    }

    for(var e=0;e<explosions.length;e++) {
        let exp = explosions[e];
        exp.t += exp.speed * secondsPassed;
        if (exp.t>exp.size) {
            explosions.splice(e,1);
        }
    }

    for (let i = 0; i < gameObjects.length; i++) {
        let obj = gameObjects[i];
        if (!obj.isDestroyed) {
            obj.draw();
        }
    }

    context.globalAlpha = 0.5;
    for (let i = 0; i < mvtButtons.length; i++) {
        mvtButtons[i].draw();
    }
    context.globalAlpha = 1;
    
    //Restituer les coeurs (1 coeur = 2 vies)
    for (let i = 0; i < Player.halfDefaultLives; i++) {
        let halfLives = Math.floor(localPlayer.lives/2);
        if (i < halfLives) {
            context.drawImage(imageCoeur, 10+10*i+windowData.translateX, 10+windowData.translateY, 10, 10);
        } else if (i >= halfLives) {
            context.globalAlpha = 0.25;
            context.drawImage(imageCoeur, 10+10*i+windowData.translateX, 10+windowData.translateY, 10, 10);        
        }
    }

    context.globalAlpha = 1;
    if (localPlayer.lives % 2 != 0) {
        context.drawImage(imageCoeur, 0, 0, imageCoeur.width/2+2, imageCoeur.height,
                      10+10*Math.floor(localPlayer.lives/2)+windowData.translateX, 10+windowData.translateY, 5, 10);
        context.globalAlpha = 0.25;
        context.drawImage(imageCoeur, imageCoeur.width/2+2, 0, imageCoeur.width/2+2, imageCoeur.height,
                        15+10*Math.floor(localPlayer.lives/2)+windowData.translateX, 10+windowData.translateY, 5, 10);
        context.globalAlpha = 1;
    }

    context.font = "12px Verdana";
    context.fillStyle = "black";
    for (let i = 0; i < messages.length; i++) {
        messages[i].draw(secondsPassed, 10+windowData.translateX, 40+i*12+windowData.translateY);
    }
    for (let i = 0; i < messages.length; i++) {
        if (! messages[i].activated) {
            messages.splice(i,1)
        }
    }
}

function isPlayerOutOfBounds(localPlayer) {
    if (localPlayer.appearLeft) {
        windowData.translateX = 0;
        resizeCanvas();
    } 
    if (localPlayer.appearRight) {
        windowData.translateX = Math.max(0, windowData.gameWidth - windowData.canvasWidth);
        resizeCanvas();
    }
    if (localPlayer.appearTop) {
        windowData.translateY = 0;
        resizeCanvas();
    } 
    if (localPlayer.appearBottom) {
        windowData.translateY = Math.max(0, windowData.gameHeight - windowData.canvasHeight);
        resizeCanvas();
    }
}

function findGameObjectById(id, all) {
    for (let i = 0; i < gameObjects.length; i++) {
            let obj = gameObjects[i];
            if (/*(all || !obj.isDestroyed) &&*/ obj.id == id) {
                return obj;
            }
        }
    return null;
}

function gameLoop(timeStamp) {
    if (localPlayer != null) {
        if (shake.activated) {
            let transXY = shake.translate();
            context.setTransform(1, 0, 0, 1, 0, 0);
            context.translate(-windowData.translateX-transXY.x,-windowData.translateY-transXY.y);
        }

        // Calculate the number of seconds passed since the last frame
        if (oldTimeStamp == null) {
            oldTimeStamp = timeStamp;
        }
        secondsPassed = (timeStamp - oldTimeStamp) / 1000;
        oldTimeStamp = timeStamp;
        for (let i = 0; i < gameObjects.length; i++) {
            let obj = gameObjects[i];
            if (!obj.isDestroyed) {
                obj.collision.newCollision = false;
                obj.update(secondsPassed);
                if (obj == localPlayer) {
                    isPlayerOutOfBounds(localPlayer);
                }
            }
        }
        draw(secondsPassed, timeStamp);
    }
          
    window.requestAnimationFrame(gameLoop);
}

function handleServerMessage(message) {
    //console.log(serverComm.id + " - reçu ");
    //console.log(message);
    if (message.text == 'PLAYER DELETED') {
        let obj = findGameObjectById(message.id, 1);
        if (obj != null) { 
            obj.setDestroyed(true);
            obj.type = 'DELETED';
        }
    } else if (message.text == 'NEW PLAYER') {
        let p = new PlayerClient(windowData, context, message);					
        if (localPlayer != null && localPlayer.id == p.id) { //Le joueur local débute son jeu, on reprend l'objet initial
            localPlayer.updateFromJson(message);
            p = localPlayer;
            //adapte le translateX/Y
            if (localPlayer.x + 100 > windowData.canvasWidth && windowData.gameWidth > windowData.canvasWidth) {
                 windowData.translateX = localPlayer.x - windowData.canvasWidth / 2;
                if (windowData.translateX + windowData.canvasWidth > windowData.gameWidth) {
                    windowData.translateX = windowData.gameWidth - windowData.canvasWidth;    
                }
            }
            if (localPlayer.y + 100 > windowData.canvasHeight && windowData.gameHeight > windowData.canvasHeight) {
                windowData.translateY = localPlayer.y - windowData.canvasHeight / 2;
                if (windowData.translateY + windowData.canvasHeight > windowData.gameHeight) {
                    windowData.translateY = windowData.gameHeight - windowData.canvasHeight;    
                }
            }
            context.setTransform(1, 0, 0, 1, 0, 0);
            context.translate(-windowData.translateX,-windowData.translateY);
        } 
        gameObjects.push(p);
        if (localPlayer == null && p.id == serverComm.id) {
            localPlayer = p;
            localPlayer.setOnPlayerEvent(onPlayerEvent);
        }
        if (localPlayer == null || localPlayer.status != PlayerStatus.IN_GAME) {
            listerJoueurs(gameObjects);
        } else {
            messages.push(new Message(`Arrivée du joueur ${p.name}`));
        }
    
    } else if (message.text == 'NEW BULLET') {
        let bullet = new Bullet(message.id, windowData, context, message.x, message.y, message.vx, message.vy, message.color);					
        gameObjects.push(bullet);
    } else if (message.text == 'NEW STONE') {
        let stone = new Stone(message.id, windowData, context, message.x, message.y, message.width, message.height, message.vx, message.vy, message.speed);					
        gameObjects.push(stone);
    } else if (message.text == 'NEW EXPLOSION') {
        explosions.push(new Explosion(message.x,message.y,25, message.t, 450, Math.random()*200+(canvas.height/2)-100));
        if (message.idOfDestroyedObj != null) {
            let obj = findGameObjectById(message.idOfDestroyedObj);
            if (obj != null) { 
                obj.isDestroyed = true
            }
        }
    } else if (message.text == 'SET GAME DATA') {
        windowData.gameWidth = message.gameWidth;
        windowData.gameHeight = message.gameHeight;
    } else if (message.text == 'UPDATE OBJECT') {
        let obj = findGameObjectById(message.id, 1);
        if (obj != null) { 
            obj.updateFromJson(message);
            if (obj == localPlayer) {
                localPlayer.right = false;
                localPlayer.left = false;
                isPlayerOutOfBounds(localPlayer);
            }
            if (message.message) {
                messages.push(new Message(message.message));
            }
        }
        if (localPlayer != null && localPlayer.status != PlayerStatus.IN_GAME) {
            listerJoueurs(gameObjects);
        }
    } else if (message.text == 'PLAYER DIES') {
        let sizeExplosion = canvas.height/2;
        for (let n = -100; n < 100; n+=20) {
            for (let m = -100; m < 100; m+=20) {
                explosions.push(new Explosion(message.x+n*2,message.y,-50, 1, 300, sizeExplosion));
                explosions.push(new Explosion(message.x,message.y+m*2,-50, 1, 300, sizeExplosion));
            }
        }

        let obj = findGameObjectById(message.id, 1);
        if (obj != null) {
            obj.lives = 0; 
            obj.isDestroyed = true;
            obj.status = message.status;
            if (localPlayer != null && localPlayer.status != PlayerStatus.IN_GAME) {
                listerJoueurs(gameObjects);
            }    
            if (obj == localPlayer) {
                messages.push(new Message(`Ton vaisseau a explosé ${message.victimeDe}`));
                shake.init();
                setTimeout(() => {
                    context.setTransform(1, 0, 0, 1, 0, 0);
                    localPlayer.status = PlayerStatus.WAITING;
                    basculerEnModeExplose(true);
                }, 2000);
            } 
        }
    } else if (message.text == 'TOTAL STATS PLAYER') {
        let player = findGameObjectById(message.id, 1);
        player.totalPartiesStats.updateFromJson(message);
    } else if (message.text == 'CURRENT STATS PLAYER') {
        localPlayer.currentPartyStats.updateFromJson(message);
    }
}
