class ProtocolHelper {

    static ExitReasons = {
        GAME_DATA_CHANGED:1,
        USER_ESCAPE:2,
        TIME_UP:3,
        SCORE_MAX:4,
        UNIQUE_PLAYER:5,
        YOU_ARE_WINNER:6,
        EXPLOSE:7
    }

    static LabelsExitReasons = {
        1:"La configuration de la salle a été modifiée",
        2:"Tu as quitté la partie",
        3:"Le temps est écoulé",
        4:"Score maximum atteint",
        5:"Il ne restait qu'un joueur",
        6:"Tu es le vainqueur",
        7:"Ton vaisseau a explosé"
    }

}

module.exports = ProtocolHelper;
