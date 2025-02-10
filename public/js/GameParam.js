class GameParam {

    static LabelsEndOfParty = {
        NONE:"jamais",
        LAST_PLAYER: "au dernier survivant",
        _2MIN:"après 2 minutes",
        _5MIN:"après 5 minutes",
        _1000PTS:"à 1000 points atteints",
        _5000PTS:"à 5000 points atteints"
    }
    
    static EndOfParty = {
        NONE:"NONE",
        LAST_PLAYER: "LAST_PLAYER",
        _2MIN:"_2MIN",
        _5MIN:"_5MIN",
        _1000PTS:"_1000PTS",
        _5000PTS:"_5000PTS"
    }
    
    static LabelsAccessRoomInGame = {
        ROOM_CLOSED:"le 1er qui ouvre la partie fait rentrer tous ceux qui sont connectés, les autres attendront la fin",
        ROOM_OPENED:"chacun rentre quand il veut"
    }

    static AccessRoomInGame = {
        ROOM_CLOSED:"ROOM_CLOSED",
        ROOM_OPENED:"ROOM_OPENED"
    }

    static LabelsComputeScore = {
        ENNEMY:"tous contre tous",
        FRIEND:"collaboratif"
    }

    static ComputeScore = {
        ENNEMY:"ENNEMY",
        FRIEND:"FRIEND"
    }
    

    constructor(endOfParty, accessRoomInGame, computeScore) {
        this.endOfParty = (endOfParty ? endOfParty : GameParam.EndOfParty.NONE);
        this.accessRoomInGame = (accessRoomInGame ? accessRoomInGame : GameParam.AccessRoomInGame.ROOM_OPENED);
        this.computeScore = (computeScore ? computeScore : GameParam.ComputeScore.ENNEMY);
    }

    toString() {
        return `la partie ${this.endOfParty == GameParam.EndOfParty.NONE ? "ne " : ""} s'arrête ${GameParam.LabelsEndOfParty[this.endOfParty]},
                ${GameParam.LabelsAccessRoomInGame[this.accessRoomInGame]},
                ${GameParam.LabelsComputeScore[this.computeScore]}
                `;
    }

    toJson() {
        return { endOfParty:this.endOfParty, accessRoomInGame:this.accessRoomInGame, computeScore:this.computeScore};
    }

    updateFromJson(json) {
        this.endOfParty = json.endOfParty;
        this.accessRoomInGame = json.accessRoomInGame;
        this.computeScore=json.computeScore;
        return this;
    }

    
    isPartyTimeLimited() {
        return (this.endOfParty == GameParam.EndOfParty._2MIN || this.endOfParty == GameParam.EndOfParty._5MIN);
    }
    
    isPartyScoreLimited() {
        return (this.endOfParty == GameParam.EndOfParty._1000PTS || this.endOfParty == GameParam.EndOfParty._5000PTS);
    }
    
    isPartyNbPlayerLimited() {
        return (this.endOfParty == GameParam.EndOfParty.LAST_PLAYER);
    }

    isPartyFinishedByNbPlayerInGame(numPlayerInGame) {
        return (this.endOfParty == GameParam.EndOfParty.LAST_PLAYER && numPlayerInGame == 1);
        //numPlayerInGame == 0
    }
    
    isPartyFinishedByTime(timeMs) {
        return (this.endOfParty == GameParam.EndOfParty._2MIN && timeMs > 2*60*1000)
            || (this.endOfParty == GameParam.EndOfParty._5MIN && timeMs > 5*60*1000);
    }

    isPartyFinishedByScore(score) {
        return (this.endOfParty == GameParam.EndOfParty._1000PTS && score >= 1000) 
            || (this.endOfParty == GameParam.EndOfParty._5000PTS && score >= 5000);
    }


}

module.exports = GameParam;