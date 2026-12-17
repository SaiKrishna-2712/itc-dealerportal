sap.ui.define([
    "com/itc/dealerportal/controller/BaseController",
    "sap/m/MessageToast",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/core/BusyIndicator",
    "sap/ui/export/Spreadsheet"
], (BaseController, MessageToast, JSONModel, Filter, FilterOperator, BusyIndicator, Spreadsheet) => {
    "use strict";

    return BaseController.extend("com.itc.dealerportal.controller.StockBidEvaluation", {

        onInit() {
            this.getView().setModel(new JSONModel(this._getInitialState()), "ui");
            this._loadReferences();
            this._loadCustomers();
        },

        _getInitialState() {
            return {
                mode: "list",
                searched: false,
                filtersVisible: true,
                filters: {
                    lotRefNo: "",
                    customer: ""
                },
                references: [],
                customers: [],
                summary: {},
                rows: [],
                selected: null,
                remarks: ""
            };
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
                    let aRows = aBids.map((o) => ({
                        gsm: fNum(o.gsm),
                        width: fNum(o.width),
                        length: fNum(o.length),
                        roll: pick(o, ["roll_od", "roll"]),
                        net: fNum(pick(o, ["net_wt", "net"])),
                        floorPrice: fNum(pick(o, ["floorPrice", "floor_price"])),
                        dealerQuotation: fNum(pick(o, ["dealerQuotation", "quotedPrice", "bidPrice", "quotation"])),
                        customer: pick(o, ["customerId", "customer_ID", "customer", "dealerId"]),
                        customerName: pick(o, ["customerName", "dealerName"]),
                        availableBidQty: fNum(pick(o, ["aval_qty", "availableBidQty"])),
                        bidQty: fNum(pick(o, ["bidQty", "bidQuantity"])),
                        maxQuote: pick(o, ["maxQuote", "maxQuoteCount"]),
                        materialClass: pick(o, ["materialClass", "category"]),
                        customerNumber: pick(o, ["customerId", "customer_ID", "customer", "dealerId"]),
                        materialNumber: pick(o, ["materialNo", "materialNumber"]),
                        productCode: pick(o, ["prod_code", "productCode"]),
                        age: pick(o, ["age"]),
                        paymentTerms: pick(o, ["paymentTerms"]),
                        sloc: pick(o, ["sloc"])
                    }));
                    BusyIndicator.hide();
                    if (!aRows.length) {
                        oUi.setProperty("/rows", []);
                        oUi.setProperty("/searched", false);
                        MessageToast.show("No bids found for this lot");
                        return;
                    }
                    oUi.setProperty("/summary", {
                        lotRefNo: sLot,
                        stockType: oData.stockType || (aBids[0] && aBids[0].stockType) || "-",
                        biddingPeriod: oData.biddingPeriod || "",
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
            MessageToast.show(`Bid approved for ${oUi.getProperty("/selected/customerName")}`);
            oUi.setProperty("/mode", "list");
            this._resetSelection();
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
            const aRefs = oUi.getProperty("/references");
            const aCustomers = oUi.getProperty("/customers");
            this._resetSelection();
            this._clearTableSearch();
            oUi.setData(Object.assign(this._getInitialState(), { references: aRefs, customers: aCustomers }));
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
                "customer", "customerName", "availableBidQty", "bidQty", "maxQuote", "materialClass"
            ];
            oBinding.filter(new Filter({
                filters: aFields.map((sField) => new Filter(sField, FilterOperator.Contains, sQuery)),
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
                { label: "Material Class", property: "materialClass" }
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