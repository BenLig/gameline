
class WrapCoord {
    
    constructor(maxX, maxY) {
        this.maxX = maxX;
        this.maxY = maxY;       
    }

    // Fonction pour gérer les coordonnées "wrap-around". 
    // Met à jour les coordonnées X/Y d'un GameObject ainsi que l'état appearRight ...
    wrap(obj) {
        let wrappedCoordX = obj.x;
        let wrappedCoordY = obj.y;

        if (obj.x < 0) {
            wrappedCoordX = obj.x + this.maxX;
            obj.appearRight = true;
        } else if (obj.x >= this.maxX) {
            wrappedCoordX = obj.x - this.maxX;
            obj.appearLeft = true;
        }
        if (obj.y < 0) {
            wrappedCoordY = obj.y + this.maxY;
            obj.appearBottom = true;
        } else if (obj.y >= this.maxY) {
            wrappedCoordY = obj.y - this.maxY;
            obj.appearTop = true;
        }

        obj.x = wrappedCoordX;
        obj.y = wrappedCoordY;
    };

}

class NoWrapCoord {

    constructor() {}
    wrap(obj) {}
}



class GameObject {

    constructor(type, id, x, y, vx, vy, width, height, speed, mass) {
        this.type = type;
        this.id = id;
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.width = width;
        this.height = height;
        this.isDestroyed = false;
        this.collision = new Collision(); 
        this.speed = speed;
        this.mass = mass;
    }

    setDestroyed() {
        this.isDestroyed = true;
    }
    
    //Retourne un objet JSON contenant les données représentant l'objet
    //associé : updateFromJson
    toJson() {
    }

    //Met à jour les données de l'objet à partir d'un objet JSON contenant les données représentant l'objet
    //associé : toJson
    updateFromJson(json) {

    }
}

class Collision {

    constructor() {
        this.isColliding = false;
        this.otherObjectColliding = null;
        this.newCollision = false;
        this.lastCollidingElapsed = null;
    }

    setColliding(isColliding, otherObject) {
        this.isColliding = isColliding;
        if (isColliding) { 
            this.newCollision = true;
            this.otherObjectColliding = otherObject;
            this.lastCollidingElapsed = 0;
        } else {
            this.newCollision = false;
            this.otherObjectColliding = null;
            this.lastCollidingElapsed = null;
        }        
    }

    isInColliding(otherObject) {
        return (this.isColliding && this.otherObjectColliding == otherObject);
    }

}

class Bullet extends GameObject {
    static colors =  [
            "#e6ecff", "#ccd9ff",
            "#b3c6ff", "#99b3ff",
            "#809fff", "#668cff",
            "#4d79ff", "#3366ff",
            "#1a53ff", "#0040ff" ];
    static defaultWidth = 7;
    static defaultSpeed = 300;
    static destroyedAt = 5;   //seconds
    static colorChangeAt = 4; //seconds
    static type = "Bullet";
    
    constructor(id, windowData, context, x, y, vx, vy, color, player, onBulletDestroyed) {
        super(Bullet.type, id, x - Bullet.defaultWidth/3, y - Bullet.defaultWidth/3, 
                vx, vy, Bullet.defaultWidth, Bullet.defaultWidth, Bullet.defaultSpeed, 50);
        this.windowData = windowData;
        this.context = context;
        this.liveElapsed = 0;
        this.color = color;
        this.color2 = "black";
        this.calculaterXandX2(0);
        this.player = player;    
        this.onBulletDestroyed = onBulletDestroyed;
    }

    updateFromJson(json) {
        this.id = json.id;
        this.x = json.x;
        this.y = json.y;
        this.r = json.r;
        this.x2 = json.x2;
        this.y2 = json.y2;
        this.vx = json.vx;
        this.vy = json.vy;  
        this.color = json.color;
        this.isDestroyed = json.isDestroyed;
        this.speed = json.speed;
    }

    toJson() {
        return { id:this.id, x:this.x, y:this.y, r:this.r, x2:this.x2, y2:this.y2, vx:this.vx, vy:this.vy, 
                 color:this.color, isDestroyed:this.isDestroyed, speed:this.speed }
    }

    calculaterXandX2(secondsPassed, wrapCoord) {
        this.oldCoordonnates = { x1:this.x, y1:this.y, x2:this.x2, y2:this.y2 };
        this.x += this.vx * secondsPassed * this.speed;
        this.y += this.vy * secondsPassed * this.speed;        
        if (wrapCoord) wrapCoord.wrap(this);
        
        this.x2 = this.x + this.width;
        this.y2 = this.y + this.width;

        this.centerX = this.x + this.width/2;
        this.centerY = this.y + this.width/2; 
        if (this.appearBottom || this.appearRight || this.appearLeft || this.appearTop ) {
            this.oldCoordonnates = { x1:this.x, y1:this.y, x2:this.x2, y2:this.y2 };
        }
    }

    draw(wrap) {
        this.context.globalAlpha = this.alpha;
        this.context.beginPath();
        this.context.strokeStyle = this.color2;
        this.context.lineWidth = 2;
        this.context.arc(this.centerX - this.windowData.translateX + wrap.x, 
                         this.centerY - this.windowData.translateY + wrap.y, 
                         (this.width/2 - 1), 0, 2 * Math.PI);
        this.context.stroke();
        this.context.fillStyle = this.color;
        this.context.fill();
        this.alpha = 1-(this.liveElapsed-Bullet.colorChangeAt);
        this.context.globalAlpha = 1;
        
        //let c = this.getCoordinatesForCollisionDetection();
        //this.context.fillStyle = 'black';//this.color;
        //this.context.fillRect(c.x1, c.y1, c.x2 - c.x1, c.y2 - c.y1);
    }

    update(secondsPassed, wrapCoord) {
        this.calculaterXandX2(secondsPassed, wrapCoord);
        this.liveElapsed += secondsPassed;        
        if (this.liveElapsed > Bullet.destroyedAt) {
            this.setDestroyed();
        } else if (this.liveElapsed >= Bullet.colorChangeAt) {
            this.color2 = this.color2 - 2;//Bullet.colors[Math.floor(1000*this.liveElapsed) % 10];
            this.alpha = 1.2-(this.liveElapsed-Bullet.colorChangeAt);
        }
    }

    setDestroyed() {
        super.setDestroyed();
        if (this.onBulletDestroyed != null) {
            this.onBulletDestroyed();
        }
    }

    //Retourne un objet x1, y1, x2, y2
    getCoordinatesForCollisionDetection() {
        return { x1 : Math.min(this.x, this.oldCoordonnates.x1), 
                 y1 : Math.min(this.y, this.oldCoordonnates.y1),
                 x2 : Math.max(this.x2, this.oldCoordonnates.x2),  
                 y2 : Math.max(this.y2, this.oldCoordonnates.y2) };
    }
}

class Stats {

    constructor() {
        this.nbGame = 0;
        this.aliveTime = 0;
        this.nbShootOk = 0;
        this.nbKilled = 0;
        this.startTimestamp = new Date().getTime();
        this.endTimestamp = null;
        this.playingTimeInMS = 0;
    }

    add(paramStats) {
        this.nbGame += paramStats.nbGame;
        this.aliveTime += paramStats.aliveTime;
        this.nbShootOk += paramStats.nbShootOk;
        this.nbKilled += paramStats.nbKilled;
        this.playingTimeInMS += (paramStats.endTimestamp - paramStats.startTimestamp);
    }

    stop() {
        this.endTimestamp = new Date().getTime();
        this.playingTimeInMS = (this.endTimestamp - this.startTimestamp);
    }

    toJson() {
        return { nbGame:this.nbGame, aliveTime:this.aliveTime, nbShootOk:this.nbShootOk, nbKilled:this.nbKilled, playingTimeInMS:this.playingTimeInMS } ;
    }

    updateFromJson(json) {
        this.nbGame = json.nbGame;
        this.aliveTime = json.aliveTime;
        this.nbShootOk = json.nbShootOk;
        this.nbKilled = json.nbKilled;
        this.playingTimeInMS = json.playingTimeInMS;
    }
}

const PlayerStatus = {
    IN_GAME:"dans le jeu",
    INIT:"en initialisation",
    WAITING:"en attente",
    ERROR:"en erreur"
}

class Player extends GameObject {
    static defaultMaxBullets = 20;
    static defaultHeight = 25;
    static defaultWidth = 10;
    static defaultSpeed = 100;
    static accelerateSpeed = 300;
    static defaultSpeedTurn = 4;
    static defaultLives = 10;
    static halfDefaultLives = Player.defaultLives/2; 
    static type = "Player";
    static minElapsedTimeForAccelerate = 0.15;
    static maxElapsedTimeForAccelerate = 1.5;
    
    constructor (id, gameData, x, y, r, col, status) {
        super(Player.type, id, x, y, Math.cos(r), Math.sin(r), 
                Player.defaultWidth, Player.defaultHeight, Player.defaultSpeed, 5000);        
        this.id = id;
        this.gameData = gameData;
        this.x2 = null;
        this.y2 = null;
        this.setAngle(r);
        this.startColliding = 0;
        this.nbBulletAlive = 0;
        this.color = col;
        this.maxBullets = Player.defaultMaxBullets; 
        this.speedTurn = Player.defaultSpeedTurn;
        this.status = status;
        this.name = "";
        this.elapsedForAccelerate = 0;
        this.totalPartiesStats = new Stats();
        this.currentPartyStats = new Stats();
    }
    
    setAngle(angle) {
        this.r = angle;
        this.vy = Math.sin(this.r);
        this.vx = Math.cos(this.r);
    }

    updateFromJson(json) {
        this.id = json.id;
        this.x = json.x;
        this.y = json.y;
        this.r = json.r;
        this.x2 = json.x2;
        this.y2 = json.y2;
        this.vx = json.vx;
        this.vy = json.vy;
        this.lives = json.lives;
        this.status = json.status;
        this.name = json.name;
        this.speed = json.speed;
        this.isDestroyed = json.isDestroyed;
        this.appearBottom = json.appearBottom;
        this.appearLeft = json.appearLeft;
        this.appearRight = json.appearRight;
        this.appearTop = json.appearTop;
        this.collision.isColliding = json.isColliding;
        this.collision.lastCollidingElapsed = json.lastCollidingElapsed;
        //this.onPlayerEvent = () => { console.log("EMPYTY");}; //par défaut aucune action sur un évènement du Player
    }

    toJson() {
        return { id:this.id, x:this.x, y:this.y, r:this.r, x2:this.x2, y2:this.y2, vx:this.vx, vy:this.vy, 
                 color:this.color, lives:this.lives, status:this.status, isDestroyed:this.isDestroyed,
                 isColliding:this.collision.isColliding, name:this.name, speed:this.speed,
                 lastCollidingElapsed:this.collision.lastCollidingElapsed,
                 appearBottom:this.appearBottom, appearLeft:this.appearLeft, 
                 appearRight:this.appearRight, appearTop:this.appearTop }
    }

    static onOutOfTheBounds(obj) {
    }

    update(secondsPassed, wrapCoord) {
        if (this.left) {
            this.setAngle(this.r - secondsPassed * this.speedTurn);
        } 
        if (this.right) {
            this.setAngle(this.r + secondsPassed * this.speedTurn);
        }

        this.oldCoordonnates = { x1:this.x, y1:this.y, x2:this.x2, y2:this.y2 };
        this.x += this.vx * secondsPassed * this.speed;
        this.y += this.vy * secondsPassed * this.speed;
        this.appearBottom = this.appearLeft = this.appearTop = this.appearRight = false;
        wrapCoord.wrap(this); 

        //if (this.appearBottom || this.appearRight || this.appearLeft || this.appearTop) {
        //    console.log("player : " + this.appearBottom + "/" + this.appearRight + "/"+ this.appearLeft +"/"+ this.appearTop);
        //}


        this.x2 = this.x + this.vx * this.height;
        this.y2 = this.y + this.vy * this.height;	

        if (this.collision.lastCollidingElapsed != null) {
            this.collision.lastCollidingElapsed += secondsPassed;
        }
    }

    //Retourne un objet { x1, y1, x2, y2 }
    getCoordinatesForCollisionDetection() {
        let c = { x1 : Math.min(this.x, this.x2), y1: Math.min(this.y, this.y2), 
                 x2 : Math.max(this.x, this.x2), y2 : Math.max(this.y, this.y2) };
        const dx = c.x2 - c.x1;
        const dy = c.y2 - c.y1;
        if (dx < this.width) {
            c.x1 -= (this.width - dx) / 2;
            c.x2 += (this.width - dx) / 2;
        }
        if (dy < this.width) {
            c.y1 -= (this.width - dy) / 2;
            c.y2 += (this.width - dy) / 2;
        }
        return c;
    }
}

class PlayerServer extends Player {

    constructor(id, gameData, x, y, r, col, status, wsConnection) {
        super(id, gameData, x, y, r, col, status);

        this.wsConnection = wsConnection;
    }

    update(secondsPassed, wrapCoord) {
        super.update(secondsPassed, wrapCoord);
    }

    reInit(x, y, angle, status) {
        this.isDestroyed = false;
        this.lives = PlayerServer.defaultLives;
        this.nbBulletAlive = 0;
        this.maxBullets = Player.defaultMaxBullets; 
        this.x = x;
        this.y = y;
        this.setAngle(angle);
        this.status = status;
        this.collision.setColliding(false);
        this.currentPartyStats = new Stats();
        this.currentPartyStats.nbGame = 1;
    }

    endParty() {
        this.currentPartyStats.stop();
        this.totalPartiesStats.add(this.currentPartyStats);
    }
}

class PlayerClient extends Player {

    static _50PI360 = 50 * Math.PI/360;
    static _310PI360 = 310 * Math.PI/360;

    constructor(gameData, context, json) {
        super(json.id, gameData, json.x, json.y, json.r, json.color, json.status);
        this.context = context;
        this.name = json.name;
        this.isDestroyed = json.isDestroyed;
        this.negativeColor = getNegativeColor(this.color);
    }

    setOnPlayerEvent(onPlayerEvent) {
        this.onPlayerEvent = onPlayerEvent;
    }

    update(secondsPassed, wrapCoord) {
        //Quand on relève le bouton "fire", on demande de tirer
        //si on n'a pas laissé appuyé trop longtemps. 
        //Côté client : on va écouter cet évènement et envoyer un message au serveur
        if (this.wasFire && !this.fire) { 
            this.onPlayerEvent(this, "FIRE");
            this.wasFire = false;
            /*if (this.elapsedOnFire < Player.minFireElapsedTimeForAccelerate) {
                this.onPlayerEvent(this, "FIRE");
            } else {
                this.speed = Player.defaultSpeed;    
                this.onPlayerEvent(this, "DEFAULTSPEED");
            }
            this.elapsedOnFire = 0;    
            this.wasFire = false;*/
        }
        if (this.wasReturn && !this.return) {
            if (this.elapsedForAccelerate < Player.minElapsedTimeForAccelerate) {
                this.onPlayerEvent(this, "RETURN");
                this.r += Math.PI;
                this.vy = Math.sin(this.r);
                this.vx = Math.cos(this.r);    
            } else {
                this.speed = Player.defaultSpeed;    
                this.onPlayerEvent(this, "DEFAULTSPEED");
            }
            this.wasReturn = false;
            this.elapsedForAccelerate = 0; 
        }   
        if (this.return) {
            this.elapsedForAccelerate += secondsPassed;
            if (this.elapsedForAccelerate > Player.minElapsedTimeForAccelerate) {
                if (this.elapsedForAccelerate < Player.maxElapsedTimeForAccelerate) {
                    if (this.speed == Player.defaultSpeed ) {
                        this.speed = PlayerServer.accelerateSpeed ; 
                        this.onPlayerEvent(this, "ACCELERATE");
                    }
               } else if (this.speed != Player.defaultSpeed) {
                   this.speed = Player.defaultSpeed;
                   this.onPlayerEvent(this, "DEFAULTSPEED");
               }
           }
       } 
       super.update(secondsPassed, wrapCoord);
    }

    draw(wrap) {
        let drawX = this.x - windowData.translateX + wrap.x;
        let drawY = this.y - windowData.translateY + wrap.y;

        let drawX2 = this.x2 - windowData.translateX + wrap.x;
        let drawY2 = this.y2 - windowData.translateY + wrap.y;

        this.context.beginPath();
        this.context.lineWidth = 3; 
        this.context.moveTo(drawX, drawY);
        
        this.context.lineTo(drawX2, drawY2);

        var y1 = 10 * Math.sin(this.r + PlayerClient._50PI360);
        var x1 = 10 * Math.cos(this.r + PlayerClient._50PI360);
        this.context.moveTo(drawX2, drawY2);
        this.context.lineTo(drawX2 - x1, drawY2 - y1);
        this.context.moveTo(drawX2, drawY2);

        var y2 = 10 * Math.sin(this.r + PlayerClient._310PI360);
        var x2 = 10 * Math.cos(this.r + PlayerClient._310PI360);
        this.context.lineTo(drawX2+x2, drawY2+y2);

        //let c = this.getCoordinatesForCollisionDetection();
        //this.context.strokeRect(c.x1, c.y1, c.x2 - c.x1, c.y2 - c.y1);
 
        if (this.collision.lastCollidingElapsed != null 
            && this.collision.lastCollidingElapsed <= 1 && (Math.floor(Math.random()*10)) % 2 == 0) {
                this.context.strokeStyle = this.negativeColor;         
            } else {		
                this.context.strokeStyle = this.color; 
            }
       
        this.context.stroke();

        context.font = "10px Verdana";
        context.fillStyle = "black";
        context.fillText(this.name, drawX - this.vx * 2, drawY - this.vy * 2);    
    }
}

class Wall {

    constructor (windowData, context, x, y, width, height, color) {
        this.context = context;
        this.windowData = windowData;
        this.x = x;
        this.y = y;
        this.x2 = x + width;
        this.y2 = y + height;
        this.width = width;
        this.height = height;
        this.vx = 0;
        this.vy = 0;
        this.startColliding = 0;
        this.color = color;
        this.speed = 0;
        this.mass = 50;
        this.type = "Wall"; 
    }

    draw(wrap) {     
        this.context.fillStyle = this.color;
        this.context.fillRect(this.x - this.windowData.translateX + wrap.x, 
                              this.y - this.windowData.translateY + wrap.y, 
                              this.width, this.height);
    }
    
    getCoordinatesForCollisionDetection() {
        return { x1 : this.x, y1: this.y, 
                 x2 : this.x2, y2 : this.y2 };
        }
        
        update() {
            //Vide
        }
    }

class Stone extends GameObject {

    static type = "Stone";
    static minSize = 20;

    constructor (id, windowData, context, x, y, width, height, vx, vy, speed) {
        super(Stone.type, id, x, y, vx, vy,width, height, speed, (width*height));
        this.context = context;
        this.windowData = windowData;
        this.x2 = x + width;
        this.y2 = y + height;
        this.startColliding = 0;
        this.imgNum = Math.random()*64;
        this.lives = Math.floor((width + height) / Stone.minSize);
    }

    toJson() {
        return { id:this.id, x:this.x, y:this.y, x2:this.x2, y2:this.y2,
                speed:this.speed, isDestroyed:this.isDestroyed, 
                width:this.width, height:this.height, vx:this.vx, vy:this.vy};
    }

    updateFromJson(json) {
        this.x = json.x;
        this.y = json.y;
        this.width = json.width;
        this.height = json.height;
        this.speed = json.speed;
        this.vx=json.vx;
        this.vy=json.vy;
        this.x2=json.x2;
        this.y2=json.y2;
        this.isDestroyed=json.isDestroyed;
    }

    drawSprite(sprite,x,y) {
        const n = 112;
        context.drawImage(stoneImg,
          16+(sprite % 8)*n,16+(Math.floor(sprite/8))*n,n-16*2,n-16*2,  // this clips the sprite!
          x,y,this.width,this.height);
   }

   draw(wrap) {
        this.drawSprite(Math.floor(this.speed*this.imgNum/10)%64, 
            this.x - this.windowData.translateX + wrap.x, 
            this.y - this.windowData.translateY + wrap.y);
   }

    getCoordinatesForCollisionDetection() {
        return { x1 : this.x, y1: this.y, 
                 x2 : this.x2, y2 : this.y2 };
    }
        
    update(secondsPassed, wrapCoord) {
        this.imgNum += secondsPassed;
        this.y += this.vy * secondsPassed * this.speed;
        this.x += this.vx * secondsPassed * this.speed;
        wrapCoord.wrap(this);

        this.x2 = this.x + this.width;
        this.y2 = this.y + this.height;
    }
}

class Alien extends GameObject {

    static type = "Alien";

    constructor(id, windowData, context, x, y, vx, vy, radius, innerRadius, speed, nbBranches) {
        super(Alien.type, id, x, y, vx, vy, radius, radius, speed, 200);

        this.windowData = windowData;
        this.context = context;
        this.radius = radius;
        this.innerRadius = innerRadius;
        this.color = "#DD11AA";
        this.rotation = 0;
        this.lives = 2;
        this.nbBranches = nbBranches;
        this.angleStep = (2 * Math.PI) / this.nbBranches;
        this.name = "Alien";
        this.totalPartiesStats = new Stats();
        this.currentPartyStats = new Stats();
        this.timeToFire = 0;
        if (typeof getNegativeColor != 'undefined') {
            this.negativeColor = getNegativeColor(this.color);    
        }
    }

    toJson() {
        return { id:this.id, x:this.x, y:this.y, innerRadius:this.innerRadius, radius:this.radius, nbBranches:this.nbBranches,
                speed:this.speed, isDestroyed:this.isDestroyed, vx:this.vx, vy:this.vy, rotation:this.rotation, timeToFire:this.timeToFire};
    }

    updateFromJson(json) {
        this.x = json.x;
        this.y = json.y;
        this.width = this.height = this.radius = json.radius;
        this.innerRadius = json.innerRadius;
        this.speed = json.speed;
        this.vx=json.vx;
        this.vy=json.vy;
        this.isDestroyed=json.isDestroyed;
        this.rotation = json.rotation;
        this.nbBranches= json.nbBranches;
        this.timeToFire = json.timeToFire;
    }

    hurt() {
        this.radius -= 2;
        return (this.radius <= this.innerRadius);
    }

    fire() {
        let bullets = null;
        if (this.timeToFire > 5) {
            bullets = [];
            this.timeToFire = 0;
            for (let i = 0; i < this.nbBranches; i++) {
                if (i % 2 == 0) {
                    const angle = i * this.angleStep + this.rotation;
                    const px = this.x + this.vx * 2 + 2*this.radius * Math.cos(angle);
                    const py = this.y + this.vy * 2 + 2*this.radius * Math.sin(angle);
                    const vx = Math.cos(angle);
                    const vy = Math.sin(angle);
                    const bullet = new Bullet(this.id, this.windowData, this.context, px, py, vx, vy, "#111111", this, ()=>{});
                    bullet.speed = 3 * this.speed;
                    bullets.push(bullet);
                }
            }
        }
        return bullets;
    }

    draw(wrap) {
        this.context.beginPath();

        for (let i = 0; i <= this.nbBranches; i++) {
            const angle = i * this.angleStep + this.rotation;
            const r = i % 2 === 0 ? this.radius : this.innerRadius; // Alterne entre rayon externe et interne
            const px = this.x - this.windowData.translateX + wrap.x + r * Math.cos(angle);
            const py = this.y - this.windowData.translateY + wrap.y + r * Math.sin(angle);
            if (i === 0) {
                this.context.moveTo(px, py);
            } else {
                this.context.lineTo(px, py);
            }
        }

        this.context.closePath();
        this.context.lineWidth = 2;
        this.context.strokeStyle = "gray"; 
//        this.context.fillStyle = this.color;
    
        if (this.timeToFire > 4 && (Math.floor(Math.random()*10)) % 2 == 0) {
            this.context.fillStyle = "black";         
        } else {		
            this.context.fillStyle = this.color; 
        }

        this.context.fill();
        this.context.stroke();
    
        // let c = this.getCoordinatesForCollisionDetection();
        //this.context.fillStyle = 'black';//this.color;
        //this.context.fillRect(c.x1, c.y1, c.x2 - c.x1, c.y2 - c.y1);

    }

    update(secondsPassed, wrapCoord) {
        this.y += this.vy * secondsPassed * this.speed;
        this.x += this.vx * secondsPassed * this.speed;
        this.rotation += secondsPassed / 2;
        wrapCoord.wrap(this);
        this.timeToFire += secondsPassed;
    }

    getCoordinatesForCollisionDetection() {
        return { x1 : this.x-this.radius, 
                 y1 : this.y-this.radius,
                 x2 : this.x+this.radius,  
                 y2 : this.y+this.radius };
    }

}

module.exports = { 
    Alien,
    WrapCoord,
    Collision,
    Bullet,
    PlayerStatus,
    PlayerServer,
    Wall,
    Stone
}



    