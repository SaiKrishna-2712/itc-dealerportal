sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast"
], function (Controller, JSONModel, MessageToast) {
    "use strict";

    return Controller.extend("com.itc.dealerportal.controller.SalesOrderDetails", {
        onInit: function () {
            this.getView().setModel(new JSONModel({ order: null }), "detail");
            this._pOrders = new JSONModel();
            this.getOwnerComponent().getRouter()
                .getRoute("RouteSalesOrderDetails")
                .attachPatternMatched(this._onRouteMatched, this);
        },

        _onRouteMatched: function (oEvent) {
            var sOrderId = oEvent.getParameter("arguments").orderId;
            this._pOrders.loadData(sap.ui.require.toUrl("com/itc/dealerportal/model/mockData/salesOrders.json"))
                .then(function () {
                    var aOrders = this._pOrders.getProperty("/orders") || [];
                    var oOrder = aOrders.find(function (oItem) {
                        return oItem.id === sOrderId;
                    });
                    if (!oOrder) {
                        MessageToast.show("Sales order not found");
                        this.onNavBack();
                        return;
                    }
                    this.getView().getModel("detail").setData(this._createDetailData(oOrder));
                }.bind(this))
                .catch(function () {
                    MessageToast.show("Unable to load sales order details");
                    this.onNavBack();
                }.bind(this));
        },

        _createDetailData: function (oOrder) {
            var sCustomer = oOrder.customer || "42-CH JAVA & COMPANY";
            var sItem = oOrder.item || "000010";
            return {
                order: oOrder,
                materialPacking: {
                    customer: "42-CH JAVA & COMPANY",
                    requirementLocation: "2000 - BCM",
                    materialNumber: "SCLHS0230",
                    packingType: "Sheet in Bundles",
                    width: "58.5",
                    length: "63.5",
                    orderQuantity: "50"
                },
                materialRows: [
                    { documentNumber: oOrder.salesOrder, company: "Jologa", city: "Erie, PL 9 8AT", contactPerson: "Wilma Koepp", postingDate: "02/26/2024", amount: "19,503.26", currency: "EUR" },
                    { documentNumber: "761302359006367", company: "Exotic Liquids", city: "Edinburgh, GU31 6QG", contactPerson: "Elaine Wyman", postingDate: "02/26/2024", amount: "33,620.26", currency: "KWD" }
                ],
                entry: {
                    poNumber: oOrder.poNumber || "948477736",
                    consignee: sCustomer,
                    endUseSegment: sCustomer,
                    endUse: sCustomer,
                    poDate: "12/10/2026",
                    deliveryAddress: sCustomer,
                    convertingPartner: sCustomer
                },
                items: [
                    { item: sItem, materialNo: "SBCXB0300", materialDesc: "CYBER XL PAC", orderQty: "537", uom: "KG", billingLocation: "2000", packingType: "BDL", paperMachine: "BPM5", price: "0", width: "34.5", length: "53.5", innerDia: "53.5", outerDia: "53.5" },
                    { item: sItem, materialNo: "SBCXB0300", materialDesc: "CYBER XL PAC", orderQty: "537", uom: "KG", billingLocation: "2000", packingType: "BDL", paperMachine: "BPM5", price: "0", width: "34.5", length: "53.5", innerDia: "53.5", outerDia: "53.5" }
                ]
            };
        },

        onNavBack: function () {
            this.getOwnerComponent().getRouter().navTo("RouteSalesOrderManagement", {}, true);
        }
    });
});
