sap.ui.define([
    "com/itc/dealerportal/controller/BaseController",
    "com/itc/dealerportal/utils/service/CustomerValueHelp",
    "sap/m/MessageToast",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/core/BusyIndicator",
    "sap/ui/export/Spreadsheet",
    "sap/ui/core/format/DateFormat",
    "sap/ui/core/Locale"
], (BaseController, CustomerValueHelp, MessageToast, JSONModel, Filter, FilterOperator, BusyIndicator, Spreadsheet, DateFormat, Locale) => {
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
            this.byId("idEvalCustomer").removeAllTokens();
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
                    lotRefNo: ""
                },
                references: [],
                summary: {},
                rows: [],
                selected: null,
                remarks: ""
            };
        },

        // ---- OData V2 helpers ----

        // V2 can return a collection as a plain array or as { results: [] }
        _toArray(vData) {
            if (Array.isArray(vData)) {
                return vData;
            }
            return (vData && vData.results) || [];
        },

        // Accepts a Date object, "/Date(...)/" or an ISO string
        _toDate(vDate) {
            if (!vDate) {
                return null;
            }
            if (vDate instanceof Date) {
                return vDate;
            }
            const aMatch = /\/Date\((-?\d+)/.exec(vDate);
            const oDate = aMatch ? new Date(Number(aMatch[1])) : new Date(vDate);
            return isNaN(oDate.getTime()) ? null : oDate;
        },

        _getODataErrorMessage(oError) {
            try {
                const vMessage = JSON.parse(oError.responseText).error.message;
                return vMessage.value || vMessage;
            } catch (e) {
                return (oError && (oError.message || oError.statusText)) || "Unknown error";
            }
        },

        _loadReferences() {
            const oUi = this.getView().getModel("ui");
            const oModel = this.getOwnerComponent().getModel("stockLotOdataModel");

            oModel.read("/getOpenAuctionReferences", {
                success: (oData) => {
                    const oRes = (oData && oData.getOpenAuctionReferences) || oData || {};
                    oUi.setProperty("/references", this._toArray(oRes).map((v) => {
                        const sRef = typeof v === "string" ? v : (v.referenceNo || v.reference || "");
                        return { key: sRef, text: sRef };
                    }).filter((o) => o.key));
                },
                error: () => {
                    MessageToast.show("Unable to load open auction references");
                }
            });
        },

        onCustomerValueHelp(oEvent) {
            CustomerValueHelp.open(this.getView(), oEvent.getSource());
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
            const sCustomer = CustomerValueHelp.getKey(this.byId("idEvalCustomer"));

            // V2 string parameters are quoted; a quote inside the value is doubled.
            // The ODataModel does the URL encoding.
            const fLiteral = (s) => "'" + String(s).replace(/'/g, "''") + "'";
            const mParams = { referenceNo: fLiteral(sLot) };
            if (sCustomer) {
                mParams.customerId = fLiteral(sCustomer);
            }

            BusyIndicator.show(0);

            oModel.read("/getReviewerAuctionBids", {
                urlParameters: mParams,
                success: (oData) => {
                    BusyIndicator.hide();
                    this._processBids(oData, sLot);
                },
                error: () => {
                    BusyIndicator.hide();
                    MessageToast.show("Unable to load bid details");
                }
            });
        },

        _processBids(oData, sLot) {
            const oUi = this.getView().getModel("ui");
            const oRes = (oData && oData.getReviewerAuctionBids) || oData || {};
            const aBids = this._toArray(oRes.bids || oRes);
            const aRows = [];
            const aBidCreated = [];
            let vValidityEnd = oRes.validityEndDateTime || "";

            const fNum = (v) => (v === null || v === undefined || v === "") ? "" : parseFloat(v);
            const pick = (o, aKeys) => {
                for (const k of aKeys) {
                    if (o[k] !== undefined && o[k] !== null) {
                        return o[k];
                    }
                }
                return "";
            };

            aBids.forEach((oCust) => {
                this._toArray(oCust.lots).forEach((o) => {
                    const oCreated = this._toDate(o.bidCreatedAt);
                    if (oCreated) {
                        aBidCreated.push(oCreated);
                    }
                    if (!vValidityEnd) {
                        vValidityEnd = o.validityEndDateTime || oCust.validityEndDateTime || "";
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

            if (!aRows.length) {
                oUi.setProperty("/rows", []);
                oUi.setProperty("/searched", false);
                MessageToast.show("No bids found for this lot");
                return;
            }

            // Bidding Period = earliest bidCreatedAt to validityEndDateTime
            const oFormat = DateFormat.getDateTimeInstance({ pattern: "dd MMM yyyy, hh:mm a" }, new Locale("en-US"));
            const fText = (v) => {
                const oDate = this._toDate(v);
                return oDate ? oFormat.format(oDate) : "";
            };
            const vBidStart = aBidCreated.length
                ? new Date(Math.min(...aBidCreated))
                : oRes.bidCreatedAt;
            const sPeriod = [fText(vBidStart), fText(vValidityEnd)].filter(Boolean).join(" - ");

            oUi.setProperty("/summary", {
                lotRefNo: sLot,
                stockType: oRes.stockType || "-",
                biddingPeriod: sPeriod || oRes.biddingPeriod || "",
                invitedDealers: oRes.totalInvitedDealers ?? "",
                bidsReceived: oRes.totalBidsReceived ?? aRows.length,
                status: oRes.status || ""
            });
            oUi.setProperty("/rows", aRows);
            oUi.setProperty("/searched", true);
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

            const oModel = this.getOwnerComponent().getModel("stockLotOdataModel");
            const sName = oSel.customerName;

            BusyIndicator.show(0);

            // POST action: callFunction handles the CSRF token itself
            oModel.callFunction("/approveBid", {
                method: "POST",
                urlParameters: {
                    referenceNo: oUi.getProperty("/summary/lotRefNo"),
                    customerId: oSel.customerNumber,
                    stockLotID: oSel.lotId
                },
                success: () => {
                    BusyIndicator.hide();
                    MessageToast.show(`Bid approved for ${sName}`);
                    oUi.setProperty("/mode", "list");
                    this._resetSelection();
                    this.onSearch(); // refresh the list with the latest bid status
                },
                error: (oError) => {
                    BusyIndicator.hide();
                    MessageToast.show(`Unable to approve bid: ${this._getODataErrorMessage(oError)}`);
                }
            });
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
            this.byId("idEvalCustomer").removeAllTokens();

            this._resetSelection();
            this._clearTableSearch();
            oUi.setData(Object.assign(this._getInitialState(), { references: aRefs }));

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