sap.ui.define([
    "com/itc/dealerportal/controller/BaseController",
    "sap/ui/Device",
    "sap/m/MessageToast",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/core/BusyIndicator"
], (BaseController, Device, MessageToast, JSONModel, Filter, FilterOperator, BusyIndicator) => {
    "use strict";

    return BaseController.extend("com.itc.dealerportal.controller.StockLotApp", {

        onInit() {
            var oMockModel = new JSONModel(
                sap.ui.require.toUrl("com/itc/dealerportal/model/mockData/stockLot.json")
            );
            this.getView().setModel(oMockModel, "dash");
            this.getView().setModel(oMockModel, "list");

            this.getRouter().getRoute("RouteStockLotApp")
                .attachPatternMatched(this._onRouteMatched, this);
        },

        _onRouteMatched: function () {
            this._loadDashboard();
        },

        // ---- OData V2 function import: getDashboardData ----
        _loadDashboard: function () {
            var oModel = this.getOwnerComponent().getModel("stockLotOdataModel");
            var oDash = this.getView().getModel("dash");

            // Don't block the page: tiles keep mock values if the API is unavailable
            oModel.metadataLoaded().then(function () {
                oModel.callFunction("/getDashboardData", {
                    method: "GET",
                    success: function (oData) {
                        oDash.setProperty("/data", this._mapDashboard(oData, oDash.getProperty("/data")));
                    }.bind(this),
                    error: function (oError) {
                        MessageToast.show("Unable to load dashboard data");
                        console.error(oError);
                    }
                });
            }.bind(this)).catch(function (oError) {
                console.error("Stock lot service metadata failed to load", oError);
            });
        },

        // TODO: adjust field names once the real response is known
        _mapDashboard: function (oData, aTiles) {
            var oRes = (oData && (oData.getDashboardData || (oData.results && oData.results[0]))) || oData || {};
            return (aTiles || []).map(function (oTile) {
                return Object.assign({}, oTile, {
                    value: oRes[oTile.key] !== undefined ? oRes[oTile.key] : oTile.value
                });
            });
        },

        formatStatusState: function (sStatus) {
            switch (sStatus) {
                case "Submitted":
                case "Under Evaluation":
                    return "Warning";
                case "Closed":
                case "SO Created":
                case "Completed":
                    return "Success";
                default:
                    return "None";
            }
        },

        onSearch: function (oEvent) {
            var sQuery = (oEvent.getParameter("query") !== undefined
                ? oEvent.getParameter("query")
                : oEvent.getParameter("newValue")) || "";
            var aFilters = sQuery
                ? [new Filter("lotNo", FilterOperator.Contains, sQuery)]
                : [];
            this.byId("stockLotTable").getBinding("items").filter(aFilters);
        },

        onCreateStockLot: function () {
            this.getRouter().navTo("RouteCreateStockLot");
        },

        onLotPress: function (oEvent) {
            // TODO: navigate to lot details once that page/design exists
            MessageToast.show("Lot details: " + oEvent.getSource().getText());
        },

        onExport: function () {
            // TODO: implement with sap.ui.export.Spreadsheet once real data is wired
            MessageToast.show("Export not available yet");
        }
    });
});