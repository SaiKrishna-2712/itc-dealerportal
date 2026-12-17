sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast"
], function (Controller, JSONModel, MessageToast) {
    "use strict";

    return Controller.extend("com.itc.dealerportal.controller.Claims", {

        onInit: function () {
            this._aClaimTypes = this._getDefaultClaimTypes();
            this._aCustomers = [];
            this._mClaimSubTypes = {};
            this.getView().setModel(new JSONModel(this._getDefaultFilters()), "filter");
            this.getView().setModel(new JSONModel(this._getDefaultUi()), "ui");
            this.getView().setModel(new JSONModel(this._getDefaultClaimEntry()), "claimEntry");

            this._loadClaimTypes();
            this._loadSubClaimTypes();
            this._loadCustomers();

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
                customers: this._aCustomers || [],
                claimType: "",
                claimTypes: this._aClaimTypes || this._getDefaultClaimTypes(),
                subClaimType: "",
                subClaimTypes: this._getDefaultSubClaimTypes(),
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

        _getDefaultClaimTypes: function () {
            return [
                { key: "01", name: "Price Difference", subTypes: [] },
                {
                    key: "02",
                    name: "Quality",
                    subTypes: ["Quality with GST", "Quality without GST", "Transit Damage", "Quantity Shortage"].map(function (sValue, iIndex) {
                        return { key: String(iIndex + 1).padStart(2, "0"), name: sValue };
                    })
                },
                { key: "03", name: "Short Shipment", subTypes: [] },
                { key: "04", name: "OD Interest Waiver", subTypes: [] },
                { key: "05", name: "Other Claims", subTypes: [] },
                { key: "06", name: "Offline Special Discount", subTypes: [] },
                { key: "07", name: "Offline Dealer Incentive", subTypes: [] },
                { key: "08", name: "Offline Cash Discount", subTypes: [] }
            ];
        },

        _getDefaultSubClaimTypes: function () {
            var oQuality = (this._aClaimTypes || []).find(function (oType) {
                return oType.key === "02";
            });
            return oQuality ? oQuality.subTypes : [];
        },

        _loadCustomers: function () {
            var oRequest = new JSONModel();
            oRequest.loadData(
                "/pspd_routing/odata/v4/zdealerportal/Customers",
                null,
                true,
                "GET",
                false,
                false,
                { Accept: "application/json" }
            ).then(function () {
                var oData = oRequest.getData();
                var aCustomers = (Array.isArray(oData) ? oData : (oData.value || []))
                    .map(function (oCustomer) {
                        var sId = String(oCustomer.Customer_ID || "").trim();
                        var sName = String(oCustomer.Customer_Name || "").trim();
                        return sId && sName ? { key: sId, name: sName } : null;
                    })
                    .filter(Boolean);
                this._aCustomers = aCustomers;
                this.getView().getModel("filter").setProperty("/customers", aCustomers);
            }.bind(this)).catch(function (oError) {
                console.error("Unable to load customers", oError);
                MessageToast.show("Unable to load customers");
            });
        },

        _loadClaimTypes: function () {
            var oModel = this.getOwnerComponent().getModel("paymentFinanceOdataModel");
            oModel.read("/ClaimTypes", {
                urlParameters: {
                    "$orderby": "code",
                    "$select": "code,description"
                },
                success: function (oData) {
                    var aTypes = this._getODataResults(oData);
                    if (!aTypes.length) {
                        return;
                    }
                    this._applyClaimTypes(aTypes);
                }.bind(this),
                error: function (oError) {
                    console.error("Unable to load Claim Types", oError);
                    MessageToast.show("Unable to load Claim Types; showing available local options.");
                }
            });
        },

        _loadSubClaimTypes: function () {
            var oModel = this.getOwnerComponent().getModel("paymentFinanceOdataModel");
            oModel.read("/ClaimTypes", {
                urlParameters: { "$expand": "subTypes" },
                success: function (oData) {
                    var aTypes = this._getODataResults(oData);
                    if (!aTypes.length) {
                        return;
                    }
                    this._mClaimSubTypes = aTypes.reduce(function (mSubTypes, oType) {
                        var aSubTypes = Array.isArray(oType.subTypes)
                            ? oType.subTypes
                            : (oType.subTypes && Array.isArray(oType.subTypes.results) ? oType.subTypes.results : []);
                        mSubTypes[String(oType.code)] = aSubTypes
                            .filter(function (oSubType) { return oSubType.active !== false; })
                            .map(function (oSubType) {
                                return { key: String(oSubType.code), name: oSubType.description };
                            });
                        return mSubTypes;
                    }, {});
                    this._applyClaimTypes(aTypes);
                }.bind(this),
                error: function (oError) {
                    console.error("Unable to load Sub Claim Types", oError);
                    MessageToast.show("Unable to load Sub Claim Types; showing available local options.");
                }
            });
        },

        _getODataResults: function (oData) {
            if (Array.isArray(oData.results)) {
                return oData.results;
            }
            if (oData.d && Array.isArray(oData.d.results)) {
                return oData.d.results;
            }
            return [];
        },

        _applyClaimTypes: function (aTypes) {
            this._aClaimTypes = aTypes.filter(function (oType) {
                return oType.active !== false;
            }).map(function (oType) {
                var sCode = String(oType.code || oType.key);
                return {
                    key: sCode,
                    name: oType.description || oType.name,
                    subTypes: this._mClaimSubTypes[sCode] || oType.subTypes || []
                };
            }.bind(this)).sort(function (oLeft, oRight) {
                return oLeft.key.localeCompare(oRight.key, undefined, { numeric: true });
            });

            var oFilterModel = this.getView().getModel("filter");
            oFilterModel.setProperty("/claimTypes", this._aClaimTypes);
            var sSelectedCode = oFilterModel.getProperty("/claimType");
            var oSelectedType = this._aClaimTypes.find(function (oType) {
                return oType.key === sSelectedCode;
            });
            oFilterModel.setProperty("/subClaimTypes", oSelectedType ? oSelectedType.subTypes : this._getDefaultSubClaimTypes());
        },

        onClaimTypeChange: function (oEvent) {
            var sClaimType = oEvent.getSource().getSelectedKey();
            var oClaimType = (this._aClaimTypes || []).find(function (oType) {
                return oType.key === sClaimType;
            });
            var oFilterModel = this.getView().getModel("filter");
            oFilterModel.setProperty("/claimType", sClaimType);
            oFilterModel.setProperty("/subClaimType", "");
            oFilterModel.setProperty("/subClaimTypes", oClaimType ? oClaimType.subTypes : []);
        },

        onSearch: function (oEvent) {
            var oView = this.getView();
            var oRequest = new JSONModel();
            oView.setBusy(true);
            oRequest.loadData(
                "/pspd_routing/odata/v4/finance/getClaims",
                null,
                true,
                "GET",
                false,
                false,
                { Accept: "application/json" }
            ).then(function () {
                var oData = oRequest.getData();
                var aClaims = (Array.isArray(oData) ? oData : (oData.value || [])).map(function (oClaim) {
                    return Object.assign({}, oClaim, {
                        selected: !!oClaim.selected,
                        claimYear: String(oClaim.claimYear || ""),
                        invoiceNumber: oClaim.invoiceNumber || "",
                        docNo: oClaim.docNo || oClaim.invoiceNumber || "",
                        docDate: oClaim.docDate ? String(oClaim.docDate).slice(0, 10) : "",
                        businessArea: oClaim.businessArea || "",
                        claimValue: Number(oClaim.claimValue) || 0,
                        claimStatus: oClaim.status || "",
                        subClaimType: oClaim.subClaimType || "",
                        consignee: oClaim.consignee || "",
                        deliveryOrder: oClaim.deliveryOrder || "",
                        item: oClaim.item || "",
                        complaintRef: oClaim.complaintRef || "",
                        paymentStatus: oClaim.paymentStatus || "",
                        invoicingLocation: oClaim.invoicingLocation || "",
                        product: oClaim.product || "",
                        sTaxType: oClaim.sTaxType || "",
                        reLaunch: !!oClaim.reLaunch,
                        recentRejectedClaim: oClaim.recentRejectedClaim || ""
                    });
                });
                oView.getModel("claims").setProperty("/claims", aClaims);
                oView.getModel("ui").setProperty("/searched", true);
                oView.getModel("ui").setProperty("/resultCount", aClaims.length);
                this._updateSelectedCount();
            }.bind(this)).catch(function (oError) {
                console.error("Unable to load claims", oError);
                MessageToast.show("Unable to load claims");
            }).finally(function () {
                oView.setBusy(false);
            });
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
