function drawArrow(ctx,fromx, fromy, tox, toy,lw,hlen,color) {
    var dx = tox - fromx;
    var dy = toy - fromy;
    var angle = Math.atan2(dy, dx);
    ctx.fillStyle=color;
    ctx.strokeStyle=color;
    ctx.lineCap = "round";
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(fromx, fromy);
    ctx.lineTo(tox, toy);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(tox, toy);
    ctx.lineTo(tox - hlen * Math.cos(angle - Math.PI / 6), toy - hlen * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(tox - hlen * Math.cos(angle)/2, toy - hlen * Math.sin(angle)/2);
    ctx.lineTo(tox - hlen * Math.cos(angle + Math.PI / 6), toy - hlen * Math.sin(angle + Math.PI / 6));
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
  }

function Message(text) {
  this.text = text;
  this.time = 2;
  this.activated = true;

  this.draw = (secondsPassed, x, y) => {
    this.time -= secondsPassed;
    this.activated = (this.time > 0);
    context.fillText(this.text, x, y);
  }

}

function Shake() {
  this.activated = false;
  this.init = () => {
    this.activated = true;
    this.t = 40;
  }
  this.translate = () => {
      this.activated = (this.t-- > 0);
      var trax = Math.random()*60-30;
      var tray = Math.random()*60-30;
      if (! this.activated) {
        trax = 0;
        tray = 0;
      }
      return { x:trax, y:tray };
  }
}

class Explosion {
  constructor(x, y, t, myimg, speed, size, context, windowData) {
    this.x = x;
    this.y = y;
    this.myimg = myimg;
    this.height = this.width = this.t = t;
    this.size = size;
    this.speed = Math.random() * speed / 2 + speed / 2;
    this.context = context;
    this.windowData = windowData;
  }

  update(secondsPassed) {
    this.t += this.speed * secondsPassed;
    this.height = this.width = this.t;
  }

  draw(wrap) {
    let drawX = this.x - this.windowData.translateX + wrap.x;
    let drawY = this.y - this.windowData.translateY + wrap.y;

    this.context.globalAlpha =1-(this.t/this.size);
    this.context.drawImage(this.myimg,
        drawX-this.t/2,
        drawY-this.t/2,
        this.t,
        this.t);
    this.context.globalAlpha=1;
  }
}

function getNegativeColor(hexColor) {
  // Supprimer le symbole '#' si présent
  if (hexColor.startsWith("#")) {
    hexColor = hexColor.slice(1);
  }

  // Convertir le code hexadécimal en valeurs RGB
  const r = parseInt(hexColor.substring(0, 2), 16);
  const g = parseInt(hexColor.substring(2, 4), 16);
  const b = parseInt(hexColor.substring(4, 6), 16);

  // Calculer le négatif de chaque composante
  const rNeg = 255 - r;
  const gNeg = 255 - g;
  const bNeg = 255 - b;

  // Reconvertir en code hexadécimal
  const negativeHex =
    "#" +
    rNeg.toString(16).padStart(2, "0") +
    gNeg.toString(16).padStart(2, "0") +
    bNeg.toString(16).padStart(2, "0");

  return negativeHex;
}