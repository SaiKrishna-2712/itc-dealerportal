sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/m/MessageBox",
    "sap/ui/core/Fragment",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/thirdparty/jquery",
    "com/itc/dealerportal/utils/service/LoggedInCustomer"
], function (Controller, JSONModel, MessageToast, MessageBox, Fragment, Filter, FilterOperator, jQuery, LoggedInCustomer) {
    "use strict";

    return Controller.extend("com.itc.dealerportal.controller.Claims", {

        onInit: function () {
            this._aClaimTypes = [];
            this._aCustomers = [];
            this._aBusinessAreas = [];
            this._aInvoicingLocations = [];
            this._aConsignees = [];
            this._oConsigneeValueHelpDialog = null;
            this._mClaimSubTypes = {};
            this._oLastSearchCriteria = null;
            this.getView().setModel(new JSONModel(this._getDefaultFilters()), "filter");
            this.getView().setModel(new JSONModel(this._getDefaultUi()), "ui");
            this.getView().setModel(new JSONModel(this._getDefaultClaimEntry()), "claimEntry");

            this._loadClaimTypes();
            this._loadBusinessAreas();
            this._loadInvoicingLocations();
            this._loadCustomers();
            this._loadConsignees();

            this.getOwnerComponent().getRouter()
                .getRoute("RouteClaims")
                .attachPatternMatched(this._onRouteMatched, this);
        },

        _onRouteMatched: function () {
            this._oLastSearchCriteria = null;
            this.getView().getModel("ui").setData(this._getDefaultUi());
            this.getView().getModel("filter").setData(this._getDefaultFilters());
            this.getView().getModel("claimEntry").setData(this._getDefaultClaimEntry());
            this.getView().getModel("claims").setProperty("/claims", []);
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
                claimTypes: this._aClaimTypes || [],
                subClaimType: "",
                subClaimTypes: [],
                businessArea: "",
                businessAreas: this._aBusinessAreas || [],
                consignee: "",
                consigneeText: "",
                consignees: this._aConsignees || [],
                docDateFrom: "",
                docDateTo: "",
                invoiceNumber: "",
                gstInvoiceNumber: "",
                invoicingLocation: "",
                invoicingLocations: this._aInvoicingLocations || [],
                product: "",
                inProcess: false
            };
        },

        _loadCustomers: function () {
            return LoggedInCustomer.loadV2(this.getOwnerComponent()).then(function (oResult) {
                this._sLoggedInCustomerId = oResult.customerId;
                this._aCustomers = oResult.customers;
                var oFilter = this.getView().getModel("filter");
                oFilter.setProperty("/customers", this._aCustomers);
            }.bind(this)).catch(function (oError) {
                console.error("Unable to load claim customers", oError);
                MessageToast.show("Unable to load customers");
            });
        },

        _loadConsignees: function () {
            return this._readAllConsignees().then(function (aConsignees) {
                var oSeen = {};
                this._aConsignees = aConsignees.map(function (oConsignee) {
                    var sKey = String(oConsignee.Customer_Id || "").trim();
                    var sName = String(oConsignee.Name || "").trim();
                    if (!sKey || oSeen[sKey]) {
                        return null;
                    }
                    oSeen[sKey] = true;
                    return { key: sKey, name: sName, text: sKey + " - " + sName };
                }).filter(Boolean);
                this.getView().getModel("filter").setProperty("/consignees", this._aConsignees);
                var oHelpModel = this.getView().getModel("consigneeHelp");
                if (oHelpModel) {
                    oHelpModel.setProperty("/items", this._aConsignees);
                }
            }.bind(this)).catch(function (oError) {
                console.error("Unable to load Consignees", oError);
                MessageToast.show("Unable to load consignees");
                return [];
            });
        },

        _readAllConsignees: function () {
            var oComponent = this.getOwnerComponent();
            return new Promise(function (resolve, reject) {
                var aAll = [];
                var fnRead = function (mUrlParams) {
                    jQuery.ajax({
                        url: "/pspd_routing/odata/v2/zdealerportal/ConsigneeSet",
                        method: "GET",
                        dataType: "json",
                        data: Object.assign({ "$filter": "App eq 'S_create'" }, mUrlParams || {}),
                        headers: Object.assign({ Accept: "application/json" },
                            oComponent.getErpHeaders ? oComponent.getErpHeaders() : {})
                    }).done(function (oResponse) {
                        var oData = oResponse && (oResponse.d || oResponse) || {};
                        var aRows = oData.results || oData.value || [];
                        aAll = aAll.concat(aRows);
                        var sNext = oData.__next || oResponse.__next || "";
                        var aNext = sNext && /[?&](\$skiptoken|\$skip)=([^&]+)/.exec(decodeURIComponent(sNext));
                        if (aNext) {
                            var mNext = {};
                            mNext[aNext[1]] = aNext[2];
                            fnRead(mNext);
                        } else {
                            resolve(aAll);
                        }
                    }).fail(function (oError) {
                        reject(oError);
                    });
                };
                fnRead(null);
            });
        },

        _getConsigneeName: function (vConsignee) {
            var sConsignee = String(vConsignee || "").trim();
            var oConsignee = (this._aConsignees || []).find(function (oItem) {
                return oItem.key.toLowerCase() === sConsignee.toLowerCase()
                    || oItem.name.toLowerCase() === sConsignee.toLowerCase();
            });
            return oConsignee ? oConsignee.name : sConsignee;
        },

        onConsigneeValueHelp: function () {
            var fnOpen = function () {
                this._prepareConsigneeValueHelp();
                this._oConsigneeValueHelpDialog.open();
                var oTable = this.byId("consigneeValueHelpTable");
                if (oTable) {
                    oTable.setBusy(true);
                }
                this._loadConsignees().then(function () {
                    if (oTable) {
                        oTable.setBusy(false);
                    }
                });
            }.bind(this);
            if (this._oConsigneeValueHelpDialog) {
                fnOpen();
                return;
            }
            Fragment.load({
                id: this.getView().getId(),
                name: "com.itc.dealerportal.view.fragments.ConsigneeValueHelp",
                controller: this
            }).then(function (oDialog) {
                this._oConsigneeValueHelpDialog = oDialog;
                this.getView().addDependent(oDialog);
                fnOpen();
            }.bind(this));
        },

        _prepareConsigneeValueHelp: function () {
            var oModel = this.getView().getModel("consigneeHelp");
            if (!oModel) {
                oModel = new JSONModel({ items: this._aConsignees || [] });
                this.getView().setModel(oModel, "consigneeHelp");
            } else {
                oModel.setProperty("/items", this._aConsignees || []);
            }
            var oSearch = this.byId("consigneeValueHelpSearch");
            if (oSearch) {
                oSearch.setValue("");
            }
            this._filterConsigneeValueHelp("");
        },

        onConsigneeValueHelpSearch: function (oEvent) {
            this._filterConsigneeValueHelp(oEvent.getParameter("newValue") || oEvent.getParameter("query") || "");
        },

        _filterConsigneeValueHelp: function (sQuery) {
            var oTable = this.byId("consigneeValueHelpTable");
            var oBinding = oTable && oTable.getBinding("items");
            var sSearch = String(sQuery || "").trim();
            if (!oBinding) {
                return;
            }
            oBinding.filter(sSearch ? [new Filter({
                filters: [
                    new Filter("key", FilterOperator.Contains, sSearch),
                    new Filter("name", FilterOperator.Contains, sSearch)
                ],
                and: false
            })] : []);
        },

        onConsigneeValueHelpSelect: function (oEvent) {
            if (oEvent.getParameter("selected") === false) {
                return;
            }
            var oItem = oEvent.getParameter("listItem") || oEvent.getSource();
            var oContext = oItem.getBindingContext("consigneeHelp");
            if (!oContext) {
                return;
            }
            var oConsignee = oContext.getObject();
            var oFilterModel = this.getView().getModel("filter");
            oFilterModel.setProperty("/consignee", oConsignee.key);
            oFilterModel.setProperty("/consigneeText", oConsignee.text);
            this._oConsigneeValueHelpDialog.close();
        },

        onConsigneeValueHelpClose: function () {
            if (this._oConsigneeValueHelpDialog) {
                this._oConsigneeValueHelpDialog.close();
            }
        },

        onConsigneeValueHelpAfterClose: function () {
            var oTable = this.byId("consigneeValueHelpTable");
            var oBinding = oTable && oTable.getBinding("items");
            if (oBinding) {
                oBinding.filter([]);
            }
            if (oTable) {
                oTable.removeSelections(true);
            }
        },

        _loadBusinessAreas: function () {
            var oModel = this.getOwnerComponent().getModel("paymentFinanceOdataModel");
            if (!oModel) {
                console.error("Payment Finance OData V2 model is not configured");
                return;
            }
            oModel.read("/BusinessAreas", {
                success: function (oData) {
                    var aBusinessAreaData = this._getODataResults(oData);
                    var aBusinessAreas = aBusinessAreaData
                        .map(function (oBusinessArea) {
                            var sCode = String(oBusinessArea.code || oBusinessArea.Code || "").trim();
                            var sDescription = String(oBusinessArea.description || oBusinessArea.Description || "").trim();
                            return sCode && sDescription ? { key: sCode, name: sDescription } : null;
                        })
                        .filter(Boolean);
                    this._aBusinessAreas = aBusinessAreas;
                    this.getView().getModel("filter").setProperty("/businessAreas", aBusinessAreas);
                }.bind(this),
                error: function (oError) {
                    this._aBusinessAreas = [];
                    this.getView().getModel("filter").setProperty("/businessAreas", []);
                    console.error("Unable to load Business Areas", oError);
                    MessageToast.show("Unable to load Business Areas");
                }.bind(this)
            });
        },

        _loadInvoicingLocations: function () {
            var oModel = this.getOwnerComponent().getModel("codeListOdataModel");
            if (!oModel) {
                console.error("Code List OData V2 model is not configured");
                this._aInvoicingLocations = [];
                this.getView().getModel("filter").setProperty("/invoicingLocations", []);
                return;
            }
            var oAuthorizationModel = this.getOwnerComponent().getModel("authorizationModel");
            var sErp = oAuthorizationModel && oAuthorizationModel.getProperty("/selectedErp");
            oModel.read("/Location", {
                headers: sErp ? { "x-erp": sErp } : {},
                success: function (oData) {
                    var aLocations = this._getODataResults(oData)
                        .map(function (oLocation) {
                            var sCode = String(oLocation.code || oLocation.Code || "").trim();
                            var sDescription = String(oLocation.description || oLocation.Description || "").trim();
                            return sCode ? { key: sCode, name: sDescription || sCode } : null;
                        })
                        .filter(Boolean);
                    this._aInvoicingLocations = aLocations;
                    this.getView().getModel("filter").setProperty("/invoicingLocations", aLocations);
                }.bind(this),
                error: function (oError) {
                    console.error("Unable to load Invoicing Locations", oError);
                    this._aInvoicingLocations = [];
                    this.getView().getModel("filter").setProperty("/invoicingLocations", []);
                    MessageToast.show("Unable to load Invoicing Locations");
                }.bind(this)
            });
        },

        _loadClaimTypes: function () {
            var oModel = this.getOwnerComponent().getModel("paymentFinanceOdataModel");
            if (!oModel) {
                console.error("Payment Finance OData V2 model is not configured");
                return;
            }
            oModel.read("/ClaimTypes", {
                urlParameters: {
                    "$orderby": "code",
                    "$expand": "subTypes"
                },
                success: function (oData) {
                    var aTypes = this._getODataResults(oData);
                    this._mClaimSubTypes = {};
                    aTypes.forEach(function (oType) {
                        var sCode = String(oType.code || oType.Code || oType.key || "");
                        var vSubTypes = oType.subTypes || oType.SubTypes || [];
                        var aSubTypes = Array.isArray(vSubTypes)
                            ? vSubTypes
                            : (vSubTypes.results || []);
                        this._mClaimSubTypes[sCode] = aSubTypes
                            .filter(function (oSubType) {
                                var vActive = oSubType.active !== undefined ? oSubType.active : oSubType.Active;
                                return vActive !== false && vActive !== "false" && vActive !== 0 && vActive !== "0";
                            })
                            .map(function (oSubType) {
                                return {
                                    key: String(oSubType.code || oSubType.Code || oSubType.key || ""),
                                    name: oSubType.description || oSubType.Description || oSubType.name || ""
                                };
                            })
                            .filter(function (oSubType) { return oSubType.key && oSubType.name; });
                    }.bind(this));
                    this._applyClaimTypes(aTypes);
                }.bind(this),
                error: function (oError) {
                    this._aClaimTypes = [];
                    this._mClaimSubTypes = {};
                    var oFilterModel = this.getView().getModel("filter");
                    oFilterModel.setProperty("/claimTypes", []);
                    oFilterModel.setProperty("/subClaimTypes", []);
                    console.error("Unable to load Claim Types", oError);
                    MessageToast.show("Unable to load Claim Types");
                }.bind(this)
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
                var vActive = oType.active !== undefined ? oType.active : oType.Active;
                return vActive !== false && vActive !== "false" && vActive !== 0 && vActive !== "0";
            }).map(function (oType) {
                var sCode = String(oType.code || oType.Code || oType.key || "");
                return {
                    key: sCode,
                    name: oType.description || oType.Description || oType.name || "",
                    subTypes: this._mClaimSubTypes[sCode] || []
                };
            }.bind(this)).filter(function (oType) {
                return oType.key && oType.name;
            }).sort(function (oLeft, oRight) {
                return oLeft.key.localeCompare(oRight.key, undefined, { numeric: true });
            });

            var oFilterModel = this.getView().getModel("filter");
            oFilterModel.setProperty("/claimTypes", this._aClaimTypes);
            var sSelectedCode = oFilterModel.getProperty("/claimType");
            var oSelectedType = this._aClaimTypes.find(function (oType) {
                return oType.key === sSelectedCode;
            });
            oFilterModel.setProperty("/subClaimTypes", oSelectedType ? oSelectedType.subTypes : []);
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
            ["claimCustomer", "claimType", "subClaimType", "claimBusinessArea", "claimInvoicingLocation"]
                .forEach(function (sId) {
                    var oComboBox = this.byId(sId);
                    if (oComboBox) {
                        oComboBox.setSelectedKey("");
                        oComboBox.setValue("");
                    }
                }.bind(this));
            ["claimConsignee", "claimDocDateFrom", "claimDocDateTo", "claimInvoiceNumber", "claimGstInvoiceNumber", "claimProduct"]
                .forEach(function (sId) {
                    var oControl = this.byId(sId);
                    if (oControl) {
                        oControl.setValue("");
                    }
                }.bind(this));
            var oInProcess = this.byId("claimInProcess");
            if (oInProcess) {
                oInProcess.setSelected(false);
            }
            this.getView().getModel("ui").setData(this._getDefaultUi());
            this.getView().getModel("claims").setProperty("/claims", []);
            this._oLastSearchCriteria = null;
        },

        onSearch: function (oEvent) {
            this._loadClaims();
        },

        _loadClaims: function () {
            var oView = this.getView();
            var oFilters = oView.getModel("filter").getData();
            var aSplitNumbers = function (sValue) {
                return String(sValue || "").split(/[\n,;]+/).map(function (sItem) {
                    return sItem.trim();
                }).filter(Boolean);
            };
            var getFilterValue = function (sPath, sControlId, bAllowTypedValue) {
                var oControl = this.byId(sControlId);
                var sValue = String(oFilters[sPath] || "").trim();
                if (bAllowTypedValue && oControl && oControl.getValue) {
                    var sTypedValue = String(oControl.getValue() || "").trim();
                    if (sTypedValue) {
                        var oMatchedItem = oControl.getItems && oControl.getItems().find(function (oItem) {
                            return String(oItem.getKey()).trim().toLowerCase() === sTypedValue.toLowerCase()
                                || String(oItem.getText()).trim().toLowerCase() === sTypedValue.toLowerCase();
                        });
                        sValue = oMatchedItem ? oMatchedItem.getKey() : sTypedValue;
                    }
                }
                if (!sValue && oControl && oControl.getSelectedKey) {
                    sValue = oControl.getSelectedKey();
                }
                return String(sValue || "").trim();
            }.bind(this);
            var oCriteria = {
                customer: getFilterValue("customer", "claimCustomer", true),
                claimType: getFilterValue("claimType", "claimType", true),
                subClaimType: getFilterValue("subClaimType", "subClaimType", true),
                businessArea: getFilterValue("businessArea", "claimBusinessArea", true),
                invoicingLocation: getFilterValue("invoicingLocation", "claimInvoicingLocation", true),
                docDateFrom: oFilters.docDateFrom ? String(oFilters.docDateFrom) : null,
                docDateTo: oFilters.docDateTo ? String(oFilters.docDateTo) : null,
                consignee: String(oFilters.consignee || "").trim(),
                product: String(oFilters.product || ""),
                invoiceNumbers: aSplitNumbers(oFilters.invoiceNumber),
                gstInvoiceNumbers: aSplitNumbers(oFilters.gstInvoiceNumber),
                inProcessClaims: !!oFilters.inProcess
            };
            var aMissingCriteria = [
                ["customer", "customer"],
                ["claimType", "claim type"],
                ["subClaimType", "sub claim type"],
                ["businessArea", "business area"],
                ["docDateFrom", "document date from"],
                ["docDateTo", "document date to"]
            ].filter(function (aField) {
                return !oCriteria[aField[0]];
            }).map(function (aField) {
                return aField[1];
            });
            if (aMissingCriteria.length) {
                console.warn("Claim search criteria are missing", aMissingCriteria);
                MessageToast.show("Select " + aMissingCriteria.join(", ") + " before searching");
                return;
            }
            oView.setBusy(true);
            var pSearch = new Promise(function (resolve, reject) {
                jQuery.ajax({
                    url: "/pspd_routing/odata/v2/finance/searchClaimInvoices",
                    method: "POST",
                    contentType: "application/json",
                    dataType: "json",
                    data: JSON.stringify({ criteria: oCriteria })
                }).done(resolve).fail(function (oError) {
                    reject(oError);
                });
            });
            pSearch.then(function (oData) {
                var aClaims = this._getODataResults(oData).map(function (oClaim) {
                    var sDocNo = oClaim.docNo || "";
                    return Object.assign({}, oClaim, {
                        selected: false,
                        customer: oCriteria.customer,
                        customerId: oCriteria.customer,
                        claimType: oCriteria.claimType,
                        claimTypeCode: oCriteria.claimType,
                        subClaimType: oCriteria.subClaimType,
                        subClaimTypeCode: oCriteria.subClaimType,
                        invoiceNumber: sDocNo,
                        gstInvoiceNumber: oClaim.gstInvoiceNo || "",
                        docNo: sDocNo,
                        deliveryOrder: oClaim.deliveryNo || "",
                        item: oClaim.itemNo || "",
                        complaintRef: oClaim.complaintRefNo || "",
                        docDate: oClaim.docDate ? String(oClaim.docDate).slice(0, 10) : "",
                        businessArea: oClaim.businessArea || "",
                        paymentStatus: oClaim.paymentStatus || "",
                        consignee: this._getConsigneeName(oClaim.consignee),
                        product: oClaim.product || "",
                        sTaxType: oClaim.staxType || "",
                        claimStatus: oClaim.claimStatus || "",
                        reLaunch: !!oClaim.relaunch,
                        recentRejectedClaim: oClaim.recentRejected ? "Yes" : "",
                        invoiceAmount: Number(oClaim.invAmount) || 0,
                        invoiceQuantity: oClaim.invQty == null ? "" : oClaim.invQty,
                        claimHistory: oClaim.claimHistory || "",
                        claimQuantity: oClaim.claimQty == null ? "" : oClaim.claimQty,
                        claimBasis: oClaim.claimBasis || "",
                        crmReferenceNumber: oClaim.crmRefNo || "",
                        claimValue: oClaim.claimValue == null ? 0 : oClaim.claimValue
                    });
                }.bind(this));
                this._oLastSearchCriteria = Object.assign({}, oCriteria);
                oView.getModel("claims").setProperty("/claims", aClaims);
                oView.getModel("ui").setProperty("/searched", true);
                oView.getModel("ui").setProperty("/resultCount", aClaims.length);
                this._updateSelectedCount();
            }.bind(this)).catch(function (oError) {
                var sMessage = "Unable to search claims";
                try {
                    var oResponse = JSON.parse(oError && oError.responseText || "{}");
                    var oApiError = oResponse.error || {};
                    var aDetails = oApiError.innererror && oApiError.innererror.errordetails || [];
                    var aMessages = aDetails.map(function (oDetail) {
                        var oDetailMessage = oDetail.message;
                        return String(oDetailMessage && typeof oDetailMessage === "object"
                            ? (oDetailMessage.value || oDetailMessage.message || "")
                            : (oDetailMessage || ""));
                    }).filter(Boolean);
                    var oApiMessage = oApiError.message;
                    if (oApiMessage && typeof oApiMessage === "object") {
                        oApiMessage = oApiMessage.value || oApiMessage.message;
                    }
                    sMessage = aMessages.length ? aMessages.join("\n") : (oApiMessage || sMessage);
                } catch (oParseError) {
                    // Keep a useful default when the response is not OData JSON.
                }
                console.error("Unable to search claim invoices", {
                    status: oError && oError.status,
                    responseText: oError && oError.responseText
                });
                MessageBox.error(sMessage, { title: "Claim search" });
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
            this._updateClaimTotals();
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

        _calculateClaimValue: function (oItem) {
            var aAmounts = [oItem.amount, oItem.otherCharges, oItem.freight];
            var hasValue = function (vValue) {
                return vValue !== null && vValue !== undefined && String(vValue).trim() !== "";
            };
            if (!aAmounts.some(hasValue)) {
                return Number(oItem.claimValue || 0);
            }
            var nTotal = aAmounts.reduce(function (nSum, vValue) {
                return nSum + (hasValue(vValue) ? Number(vValue) : 0);
            }, 0);
            return Math.round(nTotal * 100) / 100;
        },

        _updateClaimTotals: function () {
            var oUi = this.getView().getModel("ui");
            var aRows = oUi.getProperty("/selectedClaims") || [];
            var nTotal = 0;
            var iCount = 0;
            aRows.forEach(function (oRow, iIndex) {
                var nValue = this._calculateClaimValue(oRow);
                oUi.setProperty("/selectedClaims/" + iIndex + "/claimValue", Number.isFinite(nValue) ? nValue : null);
                if (oRow.selected !== false) {
                    iCount++;
                    if (Number.isFinite(nValue)) {
                        nTotal += nValue;
                    }
                }
            }.bind(this));
            oUi.setProperty("/selectedClaimCount", iCount);
            oUi.setProperty("/totalAmount", Math.round(nTotal * 100) / 100);
        },

        onClaimAmountChange: function (oEvent) {
            var oInput = oEvent.getSource();
            var oContext = oInput.getBindingContext("ui");
            var oModel = oContext.getModel();
            var sPath = oContext.getPath();
            var sField = oInput.getBinding("value").getPath();
            oModel.setProperty(sPath + "/" + sField, oEvent.getParameter("value"));
            oModel.setProperty(sPath + "/claimValue", 0);
            var nValue = this._calculateClaimValue(oContext.getObject());
            var sError = Number.isFinite(nValue) && nValue > 0 ? ""
                : this.getView().getModel("i18n").getResourceBundle().getText("claimValuePositiveError");
            oModel.setProperty(sPath + "/claimValueError", sError);
            this._updateClaimTotals();
        },

        onClaimAttachmentSizeExceed: function (oEvent) {
            var oUploader = oEvent.getSource();
            var sMessage = this.getView().getModel("i18n").getResourceBundle()
                .getText("claimAttachmentSizeError");
            oUploader.clear();
            MessageBox.error(sMessage);
        },

        _getClaimSubmissionErrorMessage: function (oError) {
            var sFallback = "Unable to submit claim";
            var oResponse = oError && oError.responseJSON;
            if (!oResponse) {
                try {
                    oResponse = JSON.parse(oError && oError.responseText || "{}");
                } catch (oParseError) {
                    return sFallback;
                }
            }
            var oApiError = oResponse && oResponse.error || {};
            var getMessage = function (vMessage) {
                return String(vMessage && typeof vMessage === "object"
                    ? (vMessage.value || vMessage.message || "")
                    : (vMessage || ""));
            };
            var aMessages = [];
            var collectDetails = function (oDetail) {
                if (!oDetail || typeof oDetail !== "object") {
                    return;
                }
                var sDetailMessage = getMessage(oDetail.message);
                if (sDetailMessage) {
                    var sTarget = oDetail.target ? String(oDetail.target) : "";
                    var sLine = sTarget ? sTarget + ": " + sDetailMessage : sDetailMessage;
                    if (aMessages.indexOf(sLine) === -1) {
                        aMessages.push(sLine);
                    }
                }
                (Array.isArray(oDetail.details) ? oDetail.details : []).forEach(collectDetails);
                var oInnerError = oDetail.innererror || {};
                (Array.isArray(oInnerError.errordetails) ? oInnerError.errordetails : []).forEach(collectDetails);
            };
            var sMessage = getMessage(oApiError.message) || sFallback;
            (Array.isArray(oApiError.details) ? oApiError.details : []).forEach(collectDetails);
            var oInnerError = oApiError.innererror || {};
            (Array.isArray(oInnerError.errordetails) ? oInnerError.errordetails : []).forEach(collectDetails);
            aMessages = aMessages.filter(function (sDetail) { return sDetail !== sMessage; });
            return aMessages.length ? sMessage + "\n\n" + aMessages.join("\n") : sMessage;
        },

        onSubmit: function () {
            var oView = this.getView();
            if (this._bSubmittingClaim) {
                return;
            }
            var oFilters = this._oLastSearchCriteria || oView.getModel("filter").getData();
            var oEntry = oView.getModel("claimEntry").getData();
            var aSelectedClaims = (oView.getModel("ui").getProperty("/selectedClaims") || [])
                .filter(function (oClaim) { return oClaim.selected !== false; });
            var toAmount = function (vValue) {
                if (vValue === null || vValue === undefined || String(vValue).trim() === "") {
                    return null;
                }
                var nValue = Number(vValue);
                return Number.isFinite(nValue) ? nValue : null;
            };
            var sCustomer = String(oFilters.customer || this._sLoggedInCustomerId || "").trim();

            if (!aSelectedClaims.length) {
                MessageToast.show("Select at least one claim item");
                return;
            }
            if (!sCustomer || !oFilters.claimType || !oFilters.subClaimType || !oFilters.businessArea) {
                MessageToast.show("Customer, claim type, sub claim type, and business area are required");
                return;
            }

            var oUi = oView.getModel("ui");
            var sValueError = oView.getModel("i18n").getResourceBundle().getText("claimValuePositiveError");
            var aInvalidItems = [];
            (oUi.getProperty("/selectedClaims") || []).forEach(function (oItem, iIndex) {
                var nValue = this._calculateClaimValue(oItem);
                var bInvalid = oItem.selected !== false && (!Number.isFinite(nValue) || nValue <= 0);
                oUi.setProperty("/selectedClaims/" + iIndex + "/claimValueError", bInvalid ? sValueError : "");
                if (bInvalid) {
                    aInvalidItems.push(String(oItem.invoiceNumber || oItem.docNo || "")
                        + " / " + String(oItem.item || oItem.itemNo || (iIndex + 1)));
                }
            }.bind(this));
            this._updateClaimTotals();
            if (aInvalidItems.length) {
                MessageBox.error(sValueError + "\n\n" + aInvalidItems.join("\n"), { title: "Claim submission" });
                return;
            }

            var aItems = aSelectedClaims.map(function (oItem) {
                var nAmount = toAmount(oItem.amount);
                var nOtherCharges = toAmount(oItem.otherCharges);
                return {
                    businessArea: String(oItem.businessArea || oFilters.businessArea || ""),
                    invoicingLocation: String(oItem.invoicingLocation || oFilters.invoicingLocation || ""),
                    invoiceNo: String(oItem.invoiceNumber || oItem.docNo || ""),
                    gstInvoiceNo: String(oItem.gstInvoiceNumber || oItem.gstInvoiceNo || ""),
                    deliveryNo: String(oItem.deliveryOrder || oItem.deliveryNo || ""),
                    itemNo: String(oItem.item || oItem.itemNo || ""),
                    invoiceDate: oItem.docDate ? String(oItem.docDate).slice(0, 10) : null,
                    invoiceAmount: toAmount(oItem.invoiceAmount),
                    invoiceQty: toAmount(oItem.invoiceQuantity),
                    claimHistory: toAmount(oItem.claimHistory),
                    product: String(oItem.product || ""),
                    claimQty: toAmount(oItem.claimQuantity),
                    claimBasis: String(oItem.claimBasis || ""),
                    amount: nAmount,
                    consignee: String(oItem.consignee || ""),
                    crmRefNo: String(oItem.crmReferenceNumber || oItem.crmRefNo || ""),
                    cenvat: !!oItem.cenvat,
                    otherCharges: nOtherCharges,
                    claimValue: this._calculateClaimValue(oItem)
                };
            }.bind(this));
            var oPayload = {
                claim: {
                    customer: sCustomer,
                    claimType: String(oFilters.claimType || ""),
                    subClaimType: String(oFilters.subClaimType || ""),
                    businessArea: String(oFilters.businessArea || ""),
                    debitNoteNo: String(oEntry.debitNoteNumber || ""),
                    debitNoteDate: oEntry.debitNoteDate ? String(oEntry.debitNoteDate).slice(0, 10) : null,
                    debitNoteAmount: toAmount(oEntry.debitNoteAmount),
                    debitNoteAmountGst: toAmount(oEntry.debitNoteGstAmount),
                    remarks: String(oEntry.remarks || ""),
                    items: aItems
                }
            };

            this._bSubmittingClaim = true;
            oView.setBusy(true);
            var oComponent = this.getOwnerComponent();
            var mHeaders = oComponent.getErpHeaders ? oComponent.getErpHeaders() : {};
            return new Promise(function (resolve, reject) {
                jQuery.ajax({
                    url: "/pspd_routing/odata/v4/finance/submitClaim",
                    headers: mHeaders,
                    method: "POST",
                    contentType: "application/json",
                    dataType: "json",
                    data: JSON.stringify(oPayload)
                }).done(resolve).fail(reject);
            }).then(function (oResult) {
                var sReference = oResult && (oResult.claimNo || oResult.ID);
                MessageToast.show(sReference ? "Claim submitted: " + sReference : "Claim submitted");
            }).catch(function (oError) {
                var sMessage = this._getClaimSubmissionErrorMessage(oError);
                console.error("Unable to submit claim", {
                    status: oError && oError.status,
                    responseText: oError && oError.responseText
                });
                MessageBox.error(sMessage, { title: "Claim submission" });
            }.bind(this)).finally(function () {
                this._bSubmittingClaim = false;
                oView.setBusy(false);
            }.bind(this));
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
            this._updateClaimTotals();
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
