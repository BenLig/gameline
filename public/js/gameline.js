/* Global variables */
const Modes = { ACCUEIL:0, EXPLOSE:1, JEU:2 };
const ModesExitGame = { EXIT_GAME:0, EXPLOSE:1 }
let mode = Modes.ACCUEIL; 
let canvas;
let context;
let localPlayer;
let serverComm;
let gameParam;
let gameObjects = new Map();

//Appelé lorsque des données structurantes sont modifiées dans le jeu 
// (paramétrage, changement de statut du player, ...)
function gameDataRefreshed() {
if (mode != Modes.JEU) {
        listerJoueurs();
        if (localPlayer != null) updateScoreIntoPage();
        if (gameParam) {   
            document.getElementById("configParty").innerHTML = gameParam.toString();
            document.getElementById("select-end-of-party").value = gameParam.endOfParty;
            document.getElementById("select-compute-score").value = gameParam.computeScore;
            document.querySelector(`input[name="configSalleAttente"][value="${gameParam.accessRoomInGame}"]`).checked = true;
        }
    }
} 

//Validation d'une nouvelle configuration
function onClickUpdateConfig() {
    gameParam.endOfParty = document.getElementById("select-end-of-party").value;
    gameParam.computeScore = document.getElementById("select-compute-score").value; 

    Object.entries(GameParam.AccessRoomInGame).forEach(a => {
        if (document.querySelector(`input[name="configSalleAttente"][value="${a[0]}"]`).checked) {
            gameParam.accessRoomInGame = a[0];
        }
    });

    overlay.style.display = "none";
    document.getElementById("gameSettings").classList.remove("show");

    let gameParamJson = gameParam.toJson();
    //Côté serveur, les paramètres de jeu sont dans l'attribut "gameParam"
    let objJson = { gameParam:gameParamJson, text:"SET GAME DATA" };
    serverComm.sendMessage(objJson);
    gameDataRefreshed();
}


function initConfigPage() {
    //Remplir le formulaire de paramétrage
    let textHtml = '';
    Object.entries(GameParam.EndOfParty).forEach(a => {
        textHtml += `<option value="${a[0]}">${GameParam.LabelsEndOfParty[a[0]]}</option>`;
    });
    document.getElementById("select-end-of-party").innerHTML = textHtml;
    textHtml = '';
    Object.entries(GameParam.ComputeScore).forEach(a => {
        textHtml += `<option value="${a[0]}">${GameParam.LabelsComputeScore[a[0]]}</option>`;
    });
    document.getElementById("select-compute-score").innerHTML = textHtml;
    textHtml = '';
    Object.entries(GameParam.AccessRoomInGame).forEach(a => {
        textHtml += `<div class="form-check">
                            <input class="form-check-input" type="radio" name="configSalleAttente" id="check_${a[0]}" value="${a[0]}">
                            <label class="form-check-label" for="check_${a[0]}">${GameParam.LabelsAccessRoomInGame[a[0]]}</label>
                        </div>`;
    });
    document.getElementById("div-select-access-room-in-game").innerHTML = textHtml;               

    // JavaScript autonome pour le plié/déplié
    const toggleButton = document.getElementById("toggleConfigureForm");
    const collapsibleContent = document.getElementById("gameSettings");
    const closeButton = document.getElementById("closeButton");
    const overlay = document.getElementById("overlay");

    // Bascule entre plié/déplié
    toggleButton.addEventListener("click", () => {
        collapsibleContent.classList.toggle("show");
        overlay.style.display = "block";  // Affiche le voile
    });

     // Fermer uniquement le contenu avec la croix
     closeButton.addEventListener("click", () => {
        overlay.style.display = "none";
        collapsibleContent.classList.remove("show");
    });

    // JavaScript autonome pour le plié/déplié
    const toggleHelpButton = document.getElementById("toggleHelp");
    const collapsibleHelpContent = document.getElementById("gameHelp");
    const closeHelpButton = document.getElementById("closeHelpButton");

    // Bascule entre plié/déplié
    toggleHelpButton.addEventListener("click", () => {
        collapsibleHelpContent.classList.toggle("show");
        overlay.style.display = "block";  // Affiche le voile
    });

    // Fermer uniquement le contenu avec la croix
    closeHelpButton.addEventListener("click", () => {
        overlay.style.display = "none";
        collapsibleHelpContent.classList.remove("show");
    });


}

function initGameline() {
    initConfigPage();
    goFullscreen();
    document.getElementById('input-nom-du-joueur').value = (localStorage.getItem("PLAYER_NAME") || "");
    basculerEnModeAccueil(true);
    canvas = document.getElementById('canvas');
    context = canvas.getContext('2d');
    initGameRun(window.location.protocol + "//" + window.location.host.replace(/:\d+/, ""), SERVER_COMM_PORT, window.location.pathname);
}



