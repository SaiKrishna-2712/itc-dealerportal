sap.ui.define([
  "sap/ui/core/mvc/Controller"
], (Controller) => {
  "use strict";

  return Controller.extend("com.itc.dealerportal.controller.BaseController", {

    doAjax: function (sUrl, sMethod, oData, rSuccess, rError, oHeaders) {
      var that = this;
      sUrl = sap.ui.require.toUrl("com/itc/dealerportal/") + sUrl;
      var headers = {
        "Content-Type": "application/json",
        "systemType": selSystem
      };
      if (oData) {
        oData = JSON.stringify(oData);
      }
      if (oHeaders) {
        if (oHeaders["Content-Type"]) {
          headers = oHeaders;
        } else {
          Object.assign(headers, oHeaders);
        }
      }

      var tempJsonModel = new sap.ui.model.json.JSONModel();
      this.getView().setModel(tempJsonModel, "tempJsonModel");
      tempJsonModel.loadData(sUrl, oData, true, sMethod, false, false, headers);
      tempJsonModel.attachRequestCompleted(function (oEvent) {
        rSuccess(oEvent.getSource().getData());
      }.bind(rSuccess));
      tempJsonModel.attachRequestFailed(function (oEvent) {
        rError(oEvent);
      }.bind(rError));
    },


    getRouter() {
      return this.getOwnerComponent().getRouter();
    },

    getModel(sName) {
      return this.getView().getModel(sName) || this.getOwnerComponent().getModel(sName);
    },

    getText(sKey, aArgs) {
      return this.getOwnerComponent().getModel("i18n").getResourceBundle().getText(sKey, aArgs);
    },

    onMenuButtonPress() {
      const oModel = this.getModel("mAppViewModel");
      oModel.setProperty("/isMenuExpanded", !oModel.getProperty("/isMenuExpanded"));
    },

    onItemSelect(oEvent) {
      const sKey = oEvent.getParameter("item").getKey();

      if (!sKey || !this.getRouter().getRoute(sKey)) {
        return;
      }
      this.getRouter().navTo(sKey);
    }
  });
});