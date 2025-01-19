class Button {

    constructor(ctx, windowData, col, colPressed) {
        this.ctx = ctx;
        this.x = null;
        this.y = null;
        this.width = null;
        this.height = null;
        this.col = col;
        this.colPressed = colPressed;
        this.isPressed = false;
        this.event = null;
        this.windowData = windowData;
    }

    setPosition(x, y, width, height) {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
    }

    draw() {
        this.ctx.fillStyle = (this.isPressed ? this.colPressed : this.col);
        let x = this.x + this.windowData.translateX;
        let y = this.y + this.windowData.translateY;
        let radius = 20;
        let width = this.width;
        let height = this.height;

        context.beginPath();
        context.moveTo(x + radius, y); // Début du rectangle avec les coins arrondis
        context.lineTo(x + width - radius, y); // Ligne du haut
        context.arcTo(x + width, y, x + width, y + height, radius); // Coin supérieur droit
        context.lineTo(x + width, y + height - radius); // Ligne de droite
        context.arcTo(x + width, y + height, x + width - width, y + height, radius); // Coin inférieur droit
        context.lineTo(x + radius, y + height); // Ligne du bas
        context.arcTo(x, y + height, x, y + height - height, radius); // Coin inférieur gauche
        context.lineTo(x, y + radius); // Ligne de gauche
        context.arcTo(x, y, x + radius, y, radius); // Coin supérieur gauche
        context.closePath();

        //context.fillStyle = this.color; // Appliquer la couleur
        context.fill(); // Remplir le rectangle
      

    }
    
    contains(posX, posY) {
        return (this.x <= posX && (this.x + this.width >= posX) 
                && this.y <= posY && (this.y + this.height >= posY));
    }

}