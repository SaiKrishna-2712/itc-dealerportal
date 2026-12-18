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
            this._aBusinessAreas = [];
            this._mClaimSubTypes = {};
            this.getView().setModel(new JSONModel(this._getDefaultFilters()), "filter");
            this.getView().setModel(new JSONModel(this._getDefaultUi()), "ui");
            this.getView().setModel(new JSONModel(this._getDefaultClaimEntry()), "claimEntry");

            this._loadClaimTypes();
            this._loadSubClaimTypes();
            this._loadCustomers();
            this._loadBusinessAreas();

            this.getOwnerComponent().getRouter()
                .getRoute("RouteClaims")
                .attachPatternMatched(this._onRouteMatched, this);
        },

        _onRouteMatched: function () {
            this.getView().getModel("ui").setData(this._getDefaultUi());
            this.getView().getModel("filter").setData(this._getDefaultFilters());
            this.getView().getModel("claimEntry").setData(this._getDefaultClaimEntry());
            this._clearSearchValidation();
            this._loadClaims();
        },

        _getDefaultUi: function () {
            return {
                step: 1,
                searched: false,
                filtersVisible: true,
                resultCount: 0,
                selectedCount: 0,
                allResultsSelected: false,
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
                businessAreas: this._aBusinessAreas || [],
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

        _loadBusinessAreas: function () {
            var oRequest = new JSONModel();
            oRequest.loadData(
                "/pspd_routing/odata/v4/finance/BusinessAreas",
                null,
                true,
                "GET",
                false,
                false,
                { Accept: "application/json" }
            ).then(function () {
                var oData = oRequest.getData();
                var aBusinessAreaData = Array.isArray(oData)
                    ? oData
                    : (oData.value || oData.results || (oData.d && oData.d.results) || []);
                var aBusinessAreas = aBusinessAreaData
                    .map(function (oBusinessArea) {
                        var sCode = String(oBusinessArea.code || "").trim();
                        var sDescription = String(oBusinessArea.description || "").trim();
                        return sCode && sDescription ? { key: sCode, name: sDescription } : null;
                    })
                    .filter(Boolean);
                this._aBusinessAreas = aBusinessAreas;
                this.getView().getModel("filter").setProperty("/businessAreas", aBusinessAreas);
            }.bind(this)).catch(function (oError) {
                console.error("Unable to load Business Areas", oError);
                MessageToast.show("Unable to load Business Areas");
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
            if (!oData) {
                return [];
            }
            if (Array.isArray(oData)) {
                return oData;
            }
            var aCandidateArrays = [
                oData.value,
                oData.results,
                oData.claims,
                oData.getClaims,
                oData.d && oData.d.results
            ];
            var aResults = aCandidateArrays.find(Array.isArray);
            if (aResults) {
                return aResults;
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
            this.byId("subClaimType").setValueState("None");
        },

        _validateSearchFilters: function () {
            var oFilters = this.getView().getModel("filter").getData();
            var aRequiredFields = [
                ["claimCustomer", oFilters.customer],
                ["claimType", oFilters.claimType],
                ["claimBusinessArea", oFilters.businessArea],
                ["claimInvoiceNumber", oFilters.invoiceNumber],
                ["claimGstInvoiceNumber", oFilters.gstInvoiceNumber]
            ];
            if (String(oFilters.claimType || "").padStart(2, "0") !== "08") {
                aRequiredFields.push(["subClaimType", oFilters.subClaimType]);
            }

            var bValid = true;
            var sRequiredMessage = this.getView().getModel("i18n").getResourceBundle().getText("requiredField");
            aRequiredFields.forEach(function (aField) {
                var oControl = this.byId(aField[0]);
                var bMissing = !String(aField[1] == null ? "" : aField[1]).trim();
                oControl.setValueState(bMissing ? "Error" : "None");
                oControl.setValueStateText(bMissing ? sRequiredMessage : "");
                bValid = bValid && !bMissing;
            }.bind(this));

            if (!bValid) {
                MessageToast.show(this.getView().getModel("i18n").getResourceBundle().getText("claimSearchRequiredFields"));
            }
            return bValid;
        },

        _clearSearchValidation: function () {
            ["claimCustomer", "claimType", "subClaimType", "claimBusinessArea", "claimInvoiceNumber", "claimGstInvoiceNumber"]
                .forEach(function (sId) {
                    var oControl = this.byId(sId);
                    if (oControl) {
                        oControl.setValueState("None");
                        oControl.setValueStateText("");
                    }
                }.bind(this));
        },

        _matchesText: function (aValues, sQuery) {
            if (!sQuery) {
                return true;
            }
            var sSearch = String(sQuery).trim().toLowerCase();
            return aValues.some(function (sValue) {
                return String(sValue == null ? "" : sValue).toLowerCase().includes(sSearch);
            });
        },

        _matchesOption: function (aValues, sKey, aOptions) {
            if (!sKey) {
                return true;
            }
            var oSelected = (aOptions || []).find(function (oOption) {
                return String(oOption.key) === String(sKey);
            });
            var aSearchValues = [sKey];
            if (oSelected) {
                aSearchValues.push(oSelected.name);
            }
            return aValues.some(function (sValue) {
                return aSearchValues.some(function (sSearchValue) {
                    return String(sValue == null ? "" : sValue).toLowerCase()
                        === String(sSearchValue == null ? "" : sSearchValue).toLowerCase();
                });
            });
        },

        _applyClaimFilters: function (aClaims) {
            var oFilters = this.getView().getModel("filter").getData();

            return aClaims.filter(function (oClaim) {
                var sDocDate = String(oClaim.docDate || "").slice(0, 10);
                var bDateMatch = (!oFilters.docDateFrom || sDocDate >= oFilters.docDateFrom)
                    && (!oFilters.docDateTo || sDocDate <= oFilters.docDateTo);
                var bInProcessMatch = !oFilters.inProcess
                    || oClaim.inProcess === true
                    || String(oClaim.inProcess).toLowerCase() === "true"
                    || /in[\s-]*process/i.test(String(oClaim.status || oClaim.claimStatus || ""));

                return this._matchesOption([
                    oClaim.customer,
                    oClaim.customerId,
                    oClaim.Customer_ID,
                    oClaim.customerName
                ], oFilters.customer, this._aCustomers)
                    && this._matchesOption([
                        oClaim.claimType,
                        oClaim.claimTypeCode,
                        oClaim.claimTypeName
                    ], oFilters.claimType, (oFilters.claimTypes || []).map(function (oType) {
                        return { key: oType.key, name: oType.name };
                    }))
                    && this._matchesOption([
                        oClaim.subClaimType,
                        oClaim.subClaimTypeCode,
                        oClaim.subClaimTypeName
                    ], oFilters.subClaimType, (oFilters.subClaimTypes || []).map(function (oType) {
                        return { key: oType.key, name: oType.name };
                    }))
                    && this._matchesOption([
                        oClaim.businessArea,
                        oClaim.businessAreaCode,
                        oClaim.businessAreaName
                    ], oFilters.businessArea, this._aBusinessAreas)
                    && this._matchesText([oClaim.consignee], oFilters.consignee)
                    && bDateMatch
                    && this._matchesText([oClaim.invoiceNumber, oClaim.docNo], oFilters.invoiceNumber)
                    && this._matchesText([oClaim.gstInvoiceNumber, oClaim.gstInvoiceNo], oFilters.gstInvoiceNumber)
                    && this._matchesOption([
                        oClaim.invoicingLocation,
                        oClaim.invoicingLocationCode,
                        oClaim.invoicingLocationName
                    ], oFilters.invoicingLocation, oFilters.invoicingLocations)
                    && this._matchesText([oClaim.product], oFilters.product)
                    && bInProcessMatch;
            }.bind(this));
        },

        onResetFilters: function () {
            this.getView().getModel("filter").setData(this._getDefaultFilters());
            this._clearSearchValidation();
            this.getView().getModel("ui").setData(this._getDefaultUi());
            this._loadClaims();
        },

        onSearch: function (oEvent) {
            if (!this._validateSearchFilters()) {
                return;
            }
            this._loadClaims();
        },

        _loadClaims: function () {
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
                var aClaims = this._getODataResults(oData).map(function (oClaim) {
                    var sInvoiceNumber = oClaim.invoiceNumber || oClaim.InvoiceNumber || oClaim.invoiceNo || "";
                    var sDocNo = oClaim.docNo || oClaim.DocNo || sInvoiceNumber;
                    return Object.assign({}, oClaim, {
                        selected: !!oClaim.selected,
                        customer: oClaim.customer || oClaim.customerId || oClaim.Customer_ID || oClaim.Customer_Name || "",
                        customerId: oClaim.customerId || oClaim.Customer_ID || "",
                        customerName: oClaim.customerName || oClaim.Customer_Name || "",
                        claimYear: String(oClaim.claimYear || oClaim.ClaimYear || ""),
                        claimType: oClaim.claimType || oClaim.ClaimType || oClaim.claimTypeName || "",
                        claimTypeCode: oClaim.claimTypeCode || oClaim.ClaimTypeCode || "",
                        invoiceNumber: sInvoiceNumber,
                        gstInvoiceNumber: oClaim.gstInvoiceNumber || oClaim.GSTInvoiceNumber || oClaim.gstInvoiceNo || "",
                        docNo: sDocNo,
                        docDate: (oClaim.docDate || oClaim.DocDate) ? String(oClaim.docDate || oClaim.DocDate).slice(0, 10) : "",
                        businessArea: oClaim.businessArea || oClaim.BusinessArea || "",
                        businessAreaCode: oClaim.businessAreaCode || oClaim.BusinessAreaCode || "",
                        claimValue: Number(oClaim.claimValue || oClaim.ClaimValue) || 0,
                        claimStatus: oClaim.status || oClaim.Status || oClaim.claimStatus || "",
                        subClaimType: oClaim.subClaimType || oClaim.SubClaimType || "",
                        subClaimTypeCode: oClaim.subClaimTypeCode || oClaim.SubClaimTypeCode || "",
                        consignee: oClaim.consignee || oClaim.Consignee || "",
                        deliveryOrder: oClaim.deliveryOrder || oClaim.DeliveryOrder || "",
                        item: oClaim.item || oClaim.Item || "",
                        complaintRef: oClaim.complaintRef || oClaim.ComplaintRef || "",
                        paymentStatus: oClaim.paymentStatus || oClaim.PaymentStatus || "",
                        invoicingLocation: oClaim.invoicingLocation || oClaim.InvoicingLocation || "",
                        invoicingLocationCode: oClaim.invoicingLocationCode || oClaim.InvoicingLocationCode || "",
                        product: oClaim.product || oClaim.Product || "",
                        sTaxType: oClaim.sTaxType || oClaim.STaxType || "",
                        reLaunch: !!(oClaim.reLaunch || oClaim.ReLaunch),
                        recentRejectedClaim: oClaim.recentRejectedClaim || oClaim.RecentRejectedClaim || ""
                    });
                });
                var aFilteredClaims = this._applyClaimFilters(aClaims);
                oView.getModel("claims").setProperty("/claims", aFilteredClaims);
                oView.getModel("ui").setProperty("/searched", true);
                oView.getModel("ui").setProperty("/resultCount", aFilteredClaims.length);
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

        onSelectAllCheckbox: function (oEvent) {
            this._setAllResultsSelected(oEvent.getParameter("selected"));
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
            var oUi = this.getView().getModel("ui");
            oUi.setProperty("/selectedCount", iCount);
            oUi.setProperty("/allResultsSelected", aClaims.length > 0 && iCount === aClaims.length);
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
