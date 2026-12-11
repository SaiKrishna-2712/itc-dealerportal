
sap.ui.define([
    "com/itc/dealerportal/controller/BaseController",
    "sap/ui/Device",
    "sap/m/MessageToast"
], (BaseController, Device, MessageToast) => {
    "use strict";

    return BaseController.extend("com.itc.dealerportal.controller.NotAuthoized", {

        onInit() {
            this.getOwnerComponent().getRouter().getRoute("RouteNotAuthorized").attachPatternMatched(this._onRoutePatternMatched, this);
        },

        _onRoutePatternMatched: function () {
            var oAuthorizationModel =
                this.getOwnerComponent()
                    .getModel("authorizationModel");

            var bHasAccess = oAuthorizationModel.getProperty("/permissions/canViewHome");

            if (bHasAccess) {
                this.getOwnerComponent()
                    .getRouter()
                    .navTo("RouteHome");
            }
        }




    });
});
