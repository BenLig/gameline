    class Collision {

    constructor() {
        this.isColliding = false;
        this.otherObjectColliding = null;
        this.newCollision = false;
        this.lastCollidingElapsed = null;
    }

    setColliding(isColliding, otherObject) {
        this.isColliding = isColliding;
        this.newCollision = true;
        this.otherObjectColliding = otherObject;
        this.lastCollidingElapsed = 0;
        if (this.isColliding) {
            this.startColliding = Date.now();
        }
        
    }

    isInColliding(otherObject) {
        return (this.isColliding && this.otherObjectColliding == otherObject);
    }

}

class Bullet {
    static colors =  [
            "#e6ecff", "#ccd9ff",
            "#b3c6ff", "#99b3ff",
            "#809fff", "#668cff",
            "#4d79ff", "#3366ff",
            "#1a53ff", "#0040ff" ];
    static defaultWidth = 6;
    static defaultSpeed = 300;
    static destroyedAt = 10000;
    static colorChangeAt = 2000;

    constructor(player, canvas, context, x, y, vx, vy) {
        this.player = player;
        this.canvas = canvas;
        this.context = context;
        this.speed = Bullet.defaultSpeed;
        this.width = Bullet.defaultWidth;
        this.x = x - this.width/2 + vx * 7;
        this.y = y - this.width/2 + vy * 7;
        this.vx = vx;
        this.vy = vy;
        this.timeCreation = null;
        this.isDestroyed = false;
        this.color = Bullet.colors[9];
        this.player.nbBulletAlive++;
        this.mass = 50;
        this.collision = new Collision(); 
        this.calculateCenter();
    }

    calculateCenter() {
        this.centerX = this.x + this.width/2;
        this.centerY = this.y + this.width/2; 
    }

    calculaterXandX2(secondsPassed) {
        let outOfTheBounds = false;
        this.oldCoordonnates = { x1:this.x, y1:this.y, x2:this.x2, y2:this.y2 };
        this.y += this.vy * secondsPassed * this.speed;
        this.x += this.vx * secondsPassed * this.speed;
        if (this.x <= 0) {
            this.x = this.canvas.width;
            outOfTheBounds = true;
        } else if (this.x >= this.canvas.width) {
            this.x = 0;
            outOfTheBounds = true;
        } else if (this.y <= 0) {
            this.y = this.canvas.height;
            outOfTheBounds = true;
        } else if (this.y >= this.canvas.height) {
            this.y = 0;
            outOfTheBounds = true;
        }
        
        this.x2 = this.x + this.width;
        this.y2 = this.y + this.width;
        if (outOfTheBounds) {
            this.oldCoordonnates = { x1:this.x, y1:this.y, x2:this.x2, y2:this.y2 };
        }
    }

    draw() {
        if (this.isDestroyed) {
            return;
        }
        this.context.beginPath();
        this.context.arc(this.centerX, this.centerY, this.width/2, 0, 2 * Math.PI);
        this.context.fillStyle = "red";
        this.context.fill();
        this.context.lineWidth = 2;
        this.context.strokeStyle = this.color;
        this.context.stroke();

        //let c = this.getOrderedCoordinates();
        //this.context.fillRect(c.x1, c.y1, c.x2 - c.x1, c.y2 - c.y1);
    }

    update(secondsPassed, timeStamp) {
        if (this.isDestroyed) {
            return;
        }
        if (this.timeCreation == null) {
            this.timeCreation = timeStamp;
        }
        this.calculaterXandX2(secondsPassed);
        this.calculateCenter();
        
        const delta =  Math.floor(timeStamp - this.timeCreation); 
        if (delta > Bullet.destroyedAt) {
            this.isDestroyed = true;
            this.player.nbBulletAlive--;
        } else if (delta > Bullet.colorChangeAt) {
            this.color = Bullet.colors[((delta - 1500) % 10)];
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

class Player {
    static defaultMaxBullets = 150;
    static defaultHeight = 25;
    static defaultWidth = 10;
    static defaultSpeed = 150;
    static defaultSpeedTurn = 4;
    static defaultLives = 10;

    constructor (canvas, context, x, y, r, col) {
        this.context = context;
        this.canvas = canvas;
        this.x = x;
        this.y = y;
        this.x2 = null;
        this.y2 = null;
        this.r = r;
        this.vx = 0;
        this.vy = 0;
        this.startColliding = 0;
        this.nbBulletAlive = 0;
        this.color = col;
        this.maxBullets = Player.defaultMaxBullets; 
        this.speed = Player.defaultSpeed;
        this.speedTurn = Player.defaultSpeedTurn;
        // Set default width and height
        this.width = Player.defaultWidth;
        this.height = Player.defaultHeight;
        this.mass = 5000;
        this.lives = Player.defaultLives;
        this.collision = new Collision(); 
    }

    draw() {
        this.context.beginPath();
        this.context.lineWidth = 3; 
        this.context.moveTo(this.x, this.y);
        
        this.vy = Math.sin(this.r);
        this.vx = Math.cos(this.r);
        var y = this.vy * this.height;
        var x = this.vx * this.height;
        this.context.lineTo(this.x + x, this.y + y);

        var y1 = 10 * Math.sin(this.r + 50 * Math.PI/360);
        var x1 = 10 * Math.cos(this.r + 50 * Math.PI/360);
        this.context.moveTo(this.x + x, this.y + y);
        this.context.lineTo(this.x + x - x1, this.y + y - y1);
        this.context.moveTo(this.x+x, this.y+y);

        var y2 = 10 * Math.sin(this.r + 310 * Math.PI/360);
        var x2 = 10 * Math.cos(this.r + 310 * Math.PI/360);
        this.context.lineTo(this.x+x+x2, this.y+y+y2);

        //let c = this.getOrderedCoordinates();
        //this.context.fillRect(c.x1, c.y1, c.x2 - c.x1, c.y2 - c.y1);

        if (this.collision.lastCollidingElapsed != null 
            && this.collision.lastCollidingElapsed <= 1) {
                 if (new Date() % 2 == 0) {
                this.context.strokeStyle = "#AAAAEE";
            } else {
                this.context.strokeStyle = "#EEEEAA";
            }
         } else {		
            this.context.strokeStyle = this.color; 
         }
        
        this.context.stroke();
    }

    calculaterXandX2(secondsPassed) {
        this.oldCoordonnates = { x1:this.x, y1:this.y, x2:this.x2, y2:this.y2 };
        this.y += this.vy * secondsPassed * this.speed;
        this.x += this.vx * secondsPassed * this.speed;
        if (this.x <= 0) {
            this.x = canvas.width;
        } else if (this.x >= canvas.width) {
            this.x = 0;
        } else if (this.y <= 0) {
            this.y = canvas.height
        } else if (this.y >= canvas.height) {
            this.y = 0;
        }
        this.x2 = this.x + this.vx * this.height;
        this.y2 = this.y + this.vy * this.height;				
    }

    update(secondsPassed, timeStamp, bLeft, bRight, bFire){
        if (bLeft.isPressed) {
            this.r -= secondsPassed * this.speedTurn;
        } 
        if (bRight.isPressed) {
            this.r += secondsPassed * this.speedTurn;
        }
        
        this.calculaterXandX2(secondsPassed);

        if (bFire.isPressed && this.nbBulletAlive <= this.maxBullets) {
            bFire.isPressed = false;
            let bullet = new Bullet(this, this.canvas, this.context, this.x2, this.y2, this.vx, this.vy);
            gameObjects.push(bullet);
        }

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
