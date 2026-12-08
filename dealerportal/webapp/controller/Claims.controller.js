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
            this.getView().setModel(new JSONModel(this._getDefaultUi()), "ui");
            this.getView().setModel(new JSONModel(this._getDefaultClaimEntry()), "claimEntry");

            this.getOwnerComponent().getRouter()
                .getRoute("RouteClaims")
                .attachPatternMatched(this._onRouteMatched, this);
        },

        _onRouteMatched: function () {
            this.getView().getModel("ui").setData(this._getDefaultUi());
            this.getView().getModel("filter").setData(this._getDefaultFilters());
            this.getView().getModel("claimEntry").setData(this._getDefaultClaimEntry());
        },

        _getDefaultUi: function () {
            return {
                step: 1,
                searched: false,
                filtersVisible: true,
                resultCount: 0,
                selectedCount: 0,
                selectedClaimCount: 0,
                selectedClaims: [],
                totalAmount: 0
            };
        },

        _getDefaultClaimEntry: function () {
            return {
                debitNoteNumber: "",
                debitNoteDate: "",
                debitNoteAmount: "",
                debitNoteGstAmount: "",
                remarks: ""
            };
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

            var aRequired = [
                oFilter.customer,
                oFilter.claimType,
                oFilter.businessArea,
                oFilter.invoiceNumber,
                oFilter.gstInvoiceNumber
            ];
            
            if (oFilter.claimType !== "Offline Cash Discount") {
                aRequired.push(oFilter.subClaimType);
            }
            var bMissing = aRequired.some(function (vValue) {
                return !vValue || !String(vValue).trim();
            });
            if (bMissing) {
                MessageToast.show(this.getView().getModel("i18n").getResourceBundle().getText("claimRequiredFields"));
                return;
            }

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
            this._updateSelectedCount();
        },

        onToggleFilters: function () {
            var oUi = this.getView().getModel("ui");
            oUi.setProperty("/filtersVisible", !oUi.getProperty("/filtersVisible"));
        },

        onNext: function () {
            this.onMoveToClaims();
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
            var oUi = this.getView().getModel("ui");
            oUi.setProperty("/selectedClaims", aSelected.map(function (oClaim) {
                return Object.assign({
                    _sourceIndex: (this.getView().getModel("claims").getProperty("/claims") || []).indexOf(oClaim),
                    invoiceAmount: 0,
                    invoiceQuantity: "",
                    claimHistory: "0",
                    claimQuantity: "",
                    amount: "",
                    crmReferenceNumber: "",
                    cenvat: false,
                    otherCharges: "",
                    freight: "",
                    remarks: ""
                }, oClaim);
            }.bind(this)));
            oUi.setProperty("/selectedClaimCount", aSelected.length);
            oUi.setProperty("/totalAmount", aSelected.reduce(function (nTotal, oClaim) {
                return nTotal + Number(oClaim.claimValue || 0);
            }, 0));
            oUi.setProperty("/step", 2);
        },

        onSelectAll: function () {
            this._setAllResultsSelected(true);
            this._updateSelectedCount();
        },

        onDeselectAll: function () {
            this._setAllResultsSelected(false);
            this._updateSelectedCount();
        },

        onClaimSelectionChange: function () {
            this._updateSelectedCount();
        },

        _updateSelectedCount: function () {
            var aClaims = this.getView().getModel("claims").getProperty("/claims") || [];
            var iCount = aClaims.filter(function (oClaim) { return oClaim.selected; }).length;
            this.getView().getModel("ui").setProperty("/selectedCount", iCount);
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

        onRemoveAllClaims: function () {
            this._setAllResultsSelected(false);
            this.getView().getModel("ui").setProperty("/selectedClaims", []);
            this.getView().getModel("ui").setProperty("/selectedClaimCount", 0);
            this.getView().getModel("ui").setProperty("/totalAmount", 0);
            this._updateSelectedCount();
        },

        onSelectedClaimToggle: function (oEvent) {
            var oContext = oEvent.getSource().getBindingContext("ui");
            var oSelectedClaim = oContext.getObject();
            var bSelected = oEvent.getParameter("selected");
            var oClaimsModel = this.getView().getModel("claims");

            oContext.getModel().setProperty(oContext.getPath() + "/selected", bSelected);
            if (oSelectedClaim._sourceIndex >= 0) {
                oClaimsModel.setProperty("/claims/" + oSelectedClaim._sourceIndex + "/selected", bSelected);
            }
            this._updateSelectedCount();
            var aSelected = (oClaimsModel.getProperty("/claims") || []).filter(function (oClaim) {
                return oClaim.selected;
            });
            this.getView().getModel("ui").setProperty("/selectedClaimCount", aSelected.length);
            this.getView().getModel("ui").setProperty("/totalAmount", aSelected.reduce(function (nTotal, oClaim) {
                return nTotal + Number(oClaim.claimValue || 0);
            }, 0));
        },

        onAdjustClaims: function () {
            MessageToast.show("Adjust selected claims in the table");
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
