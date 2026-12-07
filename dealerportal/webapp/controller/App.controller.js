
sap.ui.define([
    "com/itc/dealerportal/controller/BaseController",
    "sap/ui/Device",
    "sap/m/MessageToast"
], (BaseController, Device, MessageToast) => {
    "use strict";

    return BaseController.extend("com.itc.dealerportal.controller.App", {

        onInit() {
            var mAppViewModel = this.getOwnerComponent().getModel("mAppViewModel");
            mAppViewModel.setProperty("/isMenuExpanded", false);
            this.getOwnerComponent().getRouter()
                .attachRouteMatched(this._closeMobileMenu, this);
        },

        onMenuButtonPress() {
            var oToolPage = this.byId("toolPage");
            this._setMenuExpanded(!oToolPage.getSideExpanded());
        },

        _setMenuExpanded(bExpanded) {
            this.getOwnerComponent().getModel("mAppViewModel")
                .setProperty("/isMenuExpanded", bExpanded);
            this.byId("toolPage").setSideExpanded(bExpanded);
            this.byId("sideNavigation").setExpanded(bExpanded);
        },

        _closeMobileMenu() {
            if (Device.system.phone) {
                this._setMenuExpanded(false);
            }
        },

        onItemSelect(oEvent) {
            var sKey = oEvent.getParameter("item").getKey();
            var oRouter = this.getOwnerComponent().getRouter();

            if (oRouter.getRoute(sKey)) {
                oRouter.navTo(sKey);
            } else {
                MessageToast.show(this.getText("navigationUnavailable"));
            }

            this._closeMobileMenu();
        },

        onNotificationsPress() {
            MessageToast.show(this.getText("notificationsUnavailable"));
        },

        onAvatarPressed() {
            MessageToast.show(this.getText("profileUnavailable"));
        }

    });
});
