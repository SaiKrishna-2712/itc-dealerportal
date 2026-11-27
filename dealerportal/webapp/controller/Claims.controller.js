sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast"
], function (Controller, JSONModel, Filter, FilterOperator, MessageToast) {
    "use strict";

    return Controller.extend("com.itc.dealerportal.controller.Claims", {

        onInit: function () {
            this.getView().setModel(new JSONModel(this._getDefaultFilters()), "filter");
            this.getView().setModel(new JSONModel({ step: 1, searched: false, filtersVisible: true, resultCount: 0 }), "ui");

            this.getOwnerComponent().getRouter()
                .getRoute("RouteClaims")
                .attachPatternMatched(this._onRouteMatched, this);
        },

        _onRouteMatched: function () {
            this.getView().getModel("ui").setData({ step: 1, searched: false, filtersVisible: true, resultCount: 0 });
            this.getView().getModel("filter").setData(this._getDefaultFilters());
        },

        _getDefaultFilters: function () {
            return {
                customer: "",
                customers: [{ key: "CH_JAVA", name: "CH.Java & Company" }],
                claimType: "",
                claimTypes: [
                    "Price Difference",
                    "Quality",
                    "Short Shipment",
                    "OD Interest Waiver",
                    "Other Claims",
                    "Offline Special Discount",
                    "Offline Dealer Incentive",
                    "Offline Cash Discount"
                ].map(function (sValue) {
                    return { key: sValue, name: sValue };
                }),
                subClaimType: "",
                subClaimTypes: ["Quality with GST", "Quality without GST", "Transit Damage", "Quantity Shortage"].map(function (sValue) {
                    return { key: sValue, name: sValue };
                }),
                businessArea: "",
                businessAreas: ["Bhadrachalam", "Kovai", "Munger", "Saharanpur"].map(function (sValue) {
                    return { key: sValue, name: sValue };
                }),
                consignee: "",
                docDateFrom: "",
                docDateTo: "",
                invoiceNumber: "",
                gstInvoiceNumber: "",
                invoicingLocation: "",
                invoicingLocations: [],
                product: "",
                inProcess: false
            };
        },

        onSearch: function (oEvent) {
            var oFilter = this.getView().getModel("filter").getData();
            var aFilters = [];

            [["claimType", oFilter.claimType], ["subClaimType", oFilter.subClaimType], ["businessArea", oFilter.businessArea]]
                .forEach(function (aEntry) {
                    if (aEntry[1]) {
                        aFilters.push(new Filter(aEntry[0], FilterOperator.EQ, aEntry[1]));
                    }
                });
            [["invoiceNumber", oFilter.invoiceNumber], ["consignee", oFilter.consignee]]
                .forEach(function (aEntry) {
                    if (aEntry[1]) {
                        aFilters.push(new Filter(aEntry[0], FilterOperator.Contains, aEntry[1]));
                    }
                });
            if (oFilter.docDateFrom && oFilter.docDateTo) {
                aFilters.push(new Filter("docDate", FilterOperator.BT, oFilter.docDateFrom, oFilter.docDateTo));
            }

            var oBinding = this.byId("idClaimsTable").getBinding("items");
            if (oBinding) {
                oBinding.filter(aFilters);
                this.getView().getModel("ui").setProperty("/resultCount", oBinding.getLength());
            }
            this.getView().getModel("ui").setProperty("/searched", true);
        },

        onToggleFilters: function () {
            var oUi = this.getView().getModel("ui");
            oUi.setProperty("/filtersVisible", !oUi.getProperty("/filtersVisible"));
        },

        onNext: function () {
            this.getView().getModel("ui").setProperty("/step", 2);
        },

        onBack: function () {
            this.getView().getModel("ui").setProperty("/step", 1);
        },

        onCancel: function () {
            this.getOwnerComponent().getRouter().navTo("RouteHome");
        },

        onMoveToClaims: function () {
            var aSelected = (this.getView().getModel("claims").getProperty("/claims") || [])
                .filter(function (oClaim) { return oClaim.selected; });

            if (!aSelected.length) {
                MessageToast.show("Select at least one item");
                return;
            }
            this.getView().getModel("ui").setProperty("/step", 2);
        },

        onSelectAll: function () {
            this._setAllResultsSelected(true);
        },

        onDeselectAll: function () {
            this._setAllResultsSelected(false);
        },

        _setAllResultsSelected: function (bSelected) {
            var oModel = this.getView().getModel("claims");
            var aClaims = oModel.getProperty("/claims") || [];
            aClaims.forEach(function (oClaim) {
                oClaim.selected = bSelected;
            });
            oModel.setProperty("/claims", aClaims);
        },

        onSubmit: function () {
            MessageToast.show("Claim submitted");
        },

        onNewClaim: function () {
            MessageToast.show(this.getView().getModel("i18n").getResourceBundle().getText("newClaim"));
        },

        onActionPress: function (oEvent) {
            var oButton = oEvent.getSource();
            this._oActionContext = oButton.getBindingContext("claims");
            this.byId("claimActionMenu").openBy(oButton);
        },

        onActionSelected: function (oEvent) {
            var sAction = oEvent.getParameter("item").getKey();
            var sInvoice = this._oActionContext.getProperty("invoiceNumber");
            MessageToast.show(sAction + ": " + sInvoice);
        }
    });
});
