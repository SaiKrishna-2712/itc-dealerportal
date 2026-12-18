sap.ui.define([
    "com/itc/dealerportal/controller/BaseController",
    "sap/m/MessageToast",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/core/BusyIndicator",
    "sap/ui/export/Spreadsheet",
    "sap/ui/core/format/DateFormat",
    "sap/ui/core/Locale"
], (BaseController, MessageToast, JSONModel, Filter, FilterOperator, BusyIndicator, Spreadsheet, DateFormat, Locale) => {
    "use strict";

    return BaseController.extend("com.itc.dealerportal.controller.StockBidEvaluation", {

        onInit() {
            this.getView().setModel(new JSONModel(this._getInitialState()), "ui");
            this.getOwnerComponent().getRouter()
                .getRoute("RouteStockBidEvaluation")
                .attachPatternMatched(this._onRouteMatched, this);
        },

        _onRouteMatched() {
            this._resetSelection();
            this._clearTableSearch();
            this._clearLotRefState();
            this.getView().getModel("ui").setData(this._getInitialState());
            this._loadReferences();
            this._loadCustomers();
        },

        // Removes the validation (red) state from the lot reference field
        _clearLotRefState() {
            const oInput = this.byId("idEvalLotRef");
            if (oInput) {
                oInput.setValueState("None");
                oInput.setValueStateText("");
            }
        },

        _getInitialState() {
            return {
                mode: "list",
                searched: false,
                filtersVisible: true,
                filters: {
                    lotRefNo: "",
                    customer: "",
                    customerName: ""
                },
                references: [],
                customers: [],
                summary: {},
                rows: [],
                selected: null,
                remarks: ""
            };
        },

        // Accepts an ISO string ("2026-12-17T11:51:12.141Z"), "/Date(...)/" or a Date object
        _formatDateTime(vDate, oFormat) {
            if (!vDate) {
                return "";
            }
            if (vDate instanceof Date) {
                return oFormat.format(vDate);
            }
            const aMatch = /\/Date\((-?\d+)/.exec(vDate);
            const oDate = aMatch ? new Date(Number(aMatch[1])) : new Date(vDate);
            return isNaN(oDate.getTime()) ? "" : oFormat.format(oDate);
        },

        _loadReferences() {
            const oUi = this.getView().getModel("ui");
            const oModel = this.getOwnerComponent().getModel("stockLotOdataModel");

            oModel.read("/getOpenAuctionReferences", {
                success: (oData) => {
                    const oRes = (oData && oData.getOpenAuctionReferences) || oData || {};
                    const aList = Array.isArray(oRes) ? oRes : (oRes.results || []);
                    oUi.setProperty("/references", aList.map((v) => {
                        const sRef = typeof v === "string" ? v : (v.referenceNo || v.reference || "");
                        return { key: sRef, text: sRef };
                    }).filter((o) => o.key));
                },
                error: () => {
                    MessageToast.show("Unable to load open auction references");
                }
            });
        },

        _loadCustomers() {
            const oUi = this.getView().getModel("ui");
            const oModel = this.getOwnerComponent().getModel("customerOdataModel");

            oModel.read("/Customers", {
                success: (oData) => {
                    oUi.setProperty("/customers", (oData.results || []).map((o) => ({
                        key: (o.Customer_ID || "").trim(),
                        text: o.Customer_Name
                    })));
                },
                error: () => {
                    MessageToast.show("Unable to load customers");
                }
            });
        },

        onCustomerSuggest(oEvent) {
            const oBinding = oEvent.getSource().getBinding("suggestionItems");
            if (oBinding) {
                const sValue = (oEvent.getParameter("suggestValue") || "").trim();
                oBinding.filter(sValue ? [new Filter("text", FilterOperator.StartsWith, sValue)] : []);
            }
        },

        onCustomerValueHelp(oEvent) {
            const oInput = oEvent.getSource();
            const oBinding = oInput.getBinding("suggestionItems");
            if (oBinding) {
                oBinding.filter([]);
            }
            oInput.focus();
            setTimeout(() => oInput.showItems(() => true), 0);
        },

        onCustomerSelected(oEvent) {
            const oItem = oEvent.getParameter("selectedItem");
            if (oItem) {
                const oUi = this.getView().getModel("ui");
                oUi.setProperty("/filters/customer", oItem.getKey());
                oUi.setProperty("/filters/customerName", oItem.getText());
            }
        },

        onCustomerChange(oEvent) {
            const oUi = this.getView().getModel("ui");
            const sValue = (oEvent.getParameter("value") || "").trim();
            if (!sValue) {
                oUi.setProperty("/filters/customer", "");
                return;
            }
            const sKey = oUi.getProperty("/filters/customer");
            const aCust = oUi.getProperty("/customers") || [];
            if (aCust.some((o) => o.key === sKey && o.text === sValue)) {
                return;
            }
            const oMatch = aCust.find((o) => String(o.text || "").toLowerCase() === sValue.toLowerCase());
            oUi.setProperty("/filters/customer", oMatch ? oMatch.key : "");
        },

        onToggleFilters() {
            const oUi = this.getView().getModel("ui");
            oUi.setProperty("/filtersVisible", !oUi.getProperty("/filtersVisible"));
        },

         onSearch() {
            const oUi = this.getView().getModel("ui");
            const oInput = this.byId("idEvalLotRef");
            const sLot = (oUi.getProperty("/filters/lotRefNo") || "").trim();

            if (!sLot) {
                oInput.setValueState("Error");
                oInput.setValueStateText("Enter a stock lot reference number");
                return;
            }
            oInput.setValueState("None");

            this._resetSelection();
            this._clearTableSearch();

            const oModel = this.getOwnerComponent().getModel("stockLotOdataModel");
            const sCustomer = oUi.getProperty("/filters/customer");

            BusyIndicator.show(0);

            

            // bids (V4 function)
            const sBase = oModel.sServiceUrl.replace("/odata/v2", "/odata/v4").replace(/\/$/, "");
            let sParams = "referenceNo='" + encodeURIComponent(sLot) + "'";
            if (sCustomer) {
                sParams += ",customerId='" + encodeURIComponent(sCustomer) + "'";
            }
            const sUrl = sBase + "/getReviewerAuctionBids(" + sParams + ")";
            const fNum = (v) => (v === null || v === undefined || v === "") ? "" : parseFloat(v);
            const pick = (o, aKeys) => {
                for (const k of aKeys) {
                    if (o[k] !== undefined && o[k] !== null) {
                        return o[k];
                    }
                }
                return "";
            };

            fetch(sUrl, { headers: { Accept: "application/json" }, credentials: "include" })
                .then((oResp) => {
                    if (!oResp.ok) {
                        throw new Error(oResp.status);
                    }
                    return oResp.json();
                })
                .then((oData) => {
                    console.log("getReviewerAuctionBids", oData);
                    const aBids = Array.isArray(oData) ? oData : (oData.value || oData.bids || []);
                    const aRows = [];
                    const aBidCreated = [];
                    let sValidityEnd = oData.validityEndDateTime || "";

                    aBids.forEach((oCust) => {
                        (oCust.lots || []).forEach((o) => {
                            if (o.bidCreatedAt) {
                                aBidCreated.push(o.bidCreatedAt);
                            }
                            if (!sValidityEnd) {
                                sValidityEnd = o.validityEndDateTime || oCust.validityEndDateTime || "";
                            }
                            aRows.push({
                                gsm: fNum(o.gsm),
                                width: fNum(o.width),
                                length: fNum(o.length),
                                roll: pick(o, ["roll_od", "roll"]),
                                net: fNum(pick(o, ["net_wt", "net"])),
                                floorPrice: fNum(pick(o, ["floorPrice", "floor_price"])),
                                dealerQuotation: fNum(pick(o, ["bidPrice", "dealerQuotation", "quotedPrice"])),
                                customer: oCust.customerId || "",
                                customerName: oCust.customerName || "",
                                availableBidQty: fNum(pick(o, ["aval_qty", "availableBidQty"])),
                                bidQty: fNum(pick(o, ["bidQty", "bidQuantity"])),
                                maxQuote: pick(o, ["maxQuote", "maxQuoteCount"]),
                                materialClass: pick(o, ["category", "materialClass"]),
                                customerNumber: oCust.customerId || "",
                                materialNumber: pick(o, ["materialNo", "materialNumber"]),
                                productCode: pick(o, ["prod_code", "productCode"]),
                                sloc: pick(o, ["sloc"]),
                                age: pick(o, ["age"]),
                                materialClassic: pick(o, ["materialClassic", "description"]),
                                divisionDescription: pick(o, ["divisionDescription", "division_desc"]),
                                qualityDefect: pick(o, ["qualityDefect", "quality_defect"]),
                                paymentTerms: pick(o, ["paymentTerms", "payment_terms"]),
                                shipTo: pick(o, ["deliveryAddress", "shipTo"]),
                                bidStatus: pick(o, ["bidStatus"]),
                                lotNumber: pick(o, ["lotNumber"]),
                                lotId: pick(o, ["ID"])
                            });
                        });
                    });
                    BusyIndicator.hide();
                    if (!aRows.length) {
                        oUi.setProperty("/rows", []);
                        oUi.setProperty("/searched", false);
                        MessageToast.show("No bids found for this lot");
                        return;
                    }

                    // Bidding Period = earliest bidCreatedAt  to  validityEndDateTime
                    const oFormat = DateFormat.getDateTimeInstance({ pattern: "dd MMM yyyy, hh:mm a" }, new Locale("en-US"));
                    const sBidStart = aBidCreated.length
                        ? aBidCreated.reduce((sMin, s) => (new Date(s) < new Date(sMin) ? s : sMin))
                        : (oData.bidCreatedAt || "");
                    const sStartText = this._formatDateTime(sBidStart, oFormat);
                    const sEndText = this._formatDateTime(sValidityEnd, oFormat);
                    const sPeriod = (sStartText && sEndText) ? `${sStartText} - ${sEndText}` : (sStartText || sEndText);

                    oUi.setProperty("/summary", {
                        lotRefNo: sLot,
                        stockType: oData.stockType || "-",
                        biddingPeriod: sPeriod || oData.biddingPeriod || "",
                        invitedDealers: oData.totalInvitedDealers !== undefined ? oData.totalInvitedDealers : "",
                        bidsReceived: oData.totalBidsReceived !== undefined ? oData.totalBidsReceived : aRows.length,
                        status: oData.status || ""
                    });
                    oUi.setProperty("/rows", aRows);
                    oUi.setProperty("/searched", true);
                })
                .catch(() => {
                    BusyIndicator.hide();
                    MessageToast.show("Unable to load bid details");
                });
        },

        // ---- Reset: clears filters, results and selection (dropdown data is kept) ----
        onReset() {
            this._resetPage();
            MessageToast.show("Filters have been reset");
        },

        onRowSelect(oEvent) {
            const oItem = oEvent.getParameter("listItem");
            this.getView().getModel("ui").setProperty(
                "/selected",
                oItem ? oItem.getBindingContext("ui").getObject() : null
            );
        },

        onApprove() {
            const oUi = this.getView().getModel("ui");
            if (!oUi.getProperty("/selected")) {
                MessageToast.show("Select a bid to approve");
                return;
            }
            oUi.setProperty("/remarks", "");
            oUi.setProperty("/mode", "detail");
        },

        onConfirm() {
            const oUi = this.getView().getModel("ui");
            const oSel = oUi.getProperty("/selected");
            if (!oSel) {
                MessageToast.show("Select a bid to approve");
                return;
            }

            const oBody = {
                referenceNo: oUi.getProperty("/summary/lotRefNo"),
                customerId: oSel.customerNumber,
                stockLotID: oSel.lotId
            };
            const sBase = this._getV4Base();
            const sName = oSel.customerName;

            BusyIndicator.show(0);

            this._getCsrfToken(sBase)
                .then((sToken) => fetch(sBase + "/approveBid", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Accept: "application/json",
                        "X-CSRF-Token": sToken
                    },
                    credentials: "include",
                    body: JSON.stringify(oBody)
                }))
                .then((oResp) => {
                    if (oResp.ok) {
                        return;
                    }
                    return oResp.json().catch(() => ({})).then((oErr) => {
                        throw new Error((oErr.error && oErr.error.message) || oResp.status);
                    });
                })
                .then(() => {
                    BusyIndicator.hide();
                    MessageToast.show(`Bid approved for ${sName}`);
                    oUi.setProperty("/mode", "list");
                    this._resetSelection();
                    this.onSearch(); // refresh the list with the latest bid status
                })
                .catch((oErr) => {
                    BusyIndicator.hide();
                    MessageToast.show(`Unable to approve bid: ${oErr.message}`);
                });
        },

        _getV4Base() {
            const oModel = this.getOwnerComponent().getModel("stockLotOdataModel");
            return oModel.sServiceUrl.replace("/odata/v2", "/odata/v4").replace(/\/$/, "");
        },

        _getCsrfToken(sBase) {
            return fetch(sBase + "/", {
                method: "HEAD",
                headers: { "X-CSRF-Token": "Fetch" },
                credentials: "include"
            })
                .then((oResp) => oResp.headers.get("X-CSRF-Token") || "")
                .catch(() => "");
        },

        onNavBack() {
            this.getView().getModel("ui").setProperty("/mode", "list");
        },

        onCancel() {
            const oUi = this.getView().getModel("ui");
            if (oUi.getProperty("/mode") === "detail") {
                oUi.setProperty("/mode", "list");
                return;
            }
            // list mode: reset the page but keep the loaded dropdown data
            this._resetPage();
        },

        // Resets the page to its initial state but keeps the loaded dropdown data
        _resetPage() {
            const oUi = this.getView().getModel("ui");
            const aRefs = oUi.getProperty("/references");
            const aCustomers = oUi.getProperty("/customers");

            this._resetSelection();
            this._clearTableSearch();
            oUi.setData(Object.assign(this._getInitialState(), { references: aRefs, customers: aCustomers }));

            // clear any validation state left on the lot reference field
            this._clearLotRefState();
        },

        onTableSearch(oEvent) {
            const sQuery = (oEvent.getParameter("newValue") ?? oEvent.getParameter("query") ?? "").trim();
            const oBinding = this.byId("idEvalTable").getBinding("items");
            if (!oBinding) {
                return;
            }
            if (!sQuery) {
                oBinding.filter([]);
                return;
            }
            const aFields = [
                "gsm", "width", "length", "roll", "net", "floorPrice", "dealerQuotation",
                "customer", "customerName", "availableBidQty", "bidQty", "maxQuote", "materialClass",
                "sloc", "age", "materialClassic", "divisionDescription", "qualityDefect", "paymentTerms", "shipTo"
            ];
            oBinding.filter(new Filter({
                filters: aFields.map((sField) => new Filter({
                    path: sField,
                    test: (v) => String(v ?? "").toLowerCase().startsWith(sQuery.toLowerCase())
                })),
                and: false
            }));
        },

        onExport() {
            const aData = this.getView().getModel("ui").getProperty("/rows") || [];
            const aCols = [
                { label: "GSM", property: "gsm" },
                { label: "Width", property: "width" },
                { label: "Length", property: "length" },
                { label: "Roll", property: "roll" },
                { label: "Net", property: "net" },
                { label: "Floor Price", property: "floorPrice" },
                { label: "Dealer Quotation", property: "dealerQuotation" },
                { label: "Customer", property: "customer" },
                { label: "Customer Name", property: "customerName" },
                { label: "Available Bid Quantity", property: "availableBidQty" },
                { label: "Bid Quantity", property: "bidQty" },
                { label: "Max Quote by No. of Customers", property: "maxQuote" },
                { label: "Material Class", property: "materialClass" },
                { label: "Sloc", property: "sloc" },
                { label: "Age", property: "age" },
                { label: "Material Classic", property: "materialClassic" },
                { label: "Division Description", property: "divisionDescription" },
                { label: "Quality Defect", property: "qualityDefect" },
                { label: "Payment Terms", property: "paymentTerms" },
                { label: "Ship To", property: "shipTo" }
            ];
            new Spreadsheet({
                workbook: { columns: aCols },
                dataSource: aData,
                fileName: "Bid_Evaluation.xlsx"
            }).build().finally(() => { /* no-op */ });
        },

        onSettings() {
            MessageToast.show("Table settings - to be implemented");
        },

        _resetSelection() {
            const oTable = this.byId("idEvalTable");
            if (oTable) {
                oTable.removeSelections(true);
            }
            this.getView().getModel("ui").setProperty("/selected", null);
        },

        _clearTableSearch() {
            const oSearch = this.byId("idEvalTableSearch");
            if (oSearch) {
                oSearch.setValue("");
            }
            const oBinding = this.byId("idEvalTable") && this.byId("idEvalTable").getBinding("items");
            if (oBinding) {
                oBinding.filter([]);
            }
        }

    });
});