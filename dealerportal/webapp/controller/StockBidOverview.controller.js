sap.ui.define([
    "com/itc/dealerportal/controller/BaseController",
    "sap/m/MessageToast",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/Sorter",
    "sap/ui/export/Spreadsheet",
    "sap/ui/core/format/DateFormat",
    "sap/ui/core/Locale",
    "sap/ui/core/Fragment"
], (BaseController, MessageToast, JSONModel, Filter, FilterOperator, Sorter, Spreadsheet, DateFormat, Locale, Fragment) => {
    "use strict";

    return BaseController.extend("com.itc.dealerportal.controller.StockBidOverview", {

        _bSortDescending: false,

        onInit() {
            this.getView().setModel(new JSONModel({ dashboardKPI: [], bids: [] }), "ovw");

            this.getRouter().getRoute("RouteStockBidOverview")
                .attachPatternMatched(this._onRouteMatched, this);
        },

        _onRouteMatched() {
            this._loadOverview();
        },

        // ---- Data: same function import as the creation dashboard ----
        _loadOverview() {
            const oDataModel = this.getOwnerComponent().getModel("stockLotOdataModel");
            const oModel = this.getView().getModel("ovw");

            oDataModel.read("/getstocklotdashboard", {
                success: (oData) => {
                    this._processOverviewData(oData, oModel);
                },
                error: () => {
                    MessageToast.show("Unable to load bid overview data");
                }
            });
        },

        _processOverviewData(oData, oModel) {
            const oResult = (oData && oData.getstocklotdashboard) || {};
            const aStatusCounts = oResult.statusCounts || [];
            const aAuctions = oResult.auctions || [];

            const mCounts = aStatusCounts.reduce((mAcc, oItem) => {
                mAcc[oItem.status] = oItem.count;
                return mAcc;
            }, {});

            const aKPI = [
                { key: "totalBiddings", label: "Total Biddings", value: oResult.totalBiddings || 0, tone: "total" },
                { key: "openForBidding", label: "Open for Bidding", value: oResult.openForBidding || 0, tone: "open" },
                { key: "completed", label: "Completed", value: oResult.closedAuctions || 0, tone: "done" },
                { key: "soCreated", label: "SO Created", value: mCounts.SO_CREATED || 0, tone: "so" }
            ];

            const oDateFormat = DateFormat.getDateInstance({ pattern: "dd MMM yyyy" }, new Locale("en-US"));
            const oDateTimeFormat = DateFormat.getDateTimeInstance({ pattern: "dd MMM yyyy, hh:mm a" }, new Locale("en-US"));

            const aRows = aAuctions.map((oAuction) => {
                const sStart = this._formatServiceDate(oAuction.startDateTime, oDateTimeFormat);
                const sEnd = this._formatServiceDate(oAuction.validityEndDateTime, oDateTimeFormat);
                return {
                    lotRefNo: oAuction.referenceNo,
                    stockType: oAuction.stockType,
                    uploadedOn: this._formatServiceDate(oAuction.uploadedAt, oDateFormat),
                    biddingStart: sStart,
                    biddingEnd: sEnd,
                    biddingPeriod: sStart + " - " + sEnd,
                    invitedDealers: oAuction.invitedDealersCount || 0,
                    bidsReceived: oAuction.bidsReceived || 0,
                    status: this._getStatusText(oAuction.status)
                };
            });

            oModel.setProperty("/dashboardKPI", aKPI);
            oModel.setProperty("/bids", aRows);
        },

        // Converts "/Date(1796809817068+0000)/" (or a Date object) to display text
        _formatServiceDate(vDate, oFormat) {
            if (!vDate) {
                return "";
            }
            if (vDate instanceof Date) {
                return oFormat.format(vDate);
            }
            const aMatch = /\/Date\((-?\d+)/.exec(vDate);
            return aMatch ? oFormat.format(new Date(Number(aMatch[1]))) : "";
        },

        _getStatusText(sStatus) {
            const mStatus = {
                OPEN: "Open",
                UPLOADED: "Uploaded",
                SUBMITTED: "Submitted",
                CLOSED: "Closed",
                UNDER_EVALUATION: "Under Evaluation",
                SO_CREATED: "SO Created",
                COMPLETED: "Completed"
            };
            return mStatus[sStatus] || sStatus || "";
        },

        formatStatusState(sStatus) {
            switch (sStatus) {
                case "Open":
                case "Uploaded":
                    return "Information";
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

        // ---- Table: search / sort / export ----
        onTableSearch(oEvent) {
            const sQuery = (oEvent.getParameter("newValue") ?? oEvent.getParameter("query") ?? "").trim();
            const oBinding = this.byId("idBidOverviewTable").getBinding("items");
            if (!oBinding) {
                return;
            }
            if (!sQuery) {
                oBinding.filter([]);
                return;
            }
            // string fields only: Contains is not supported on numbers
            const aFields = ["lotRefNo", "uploadedOn", "biddingPeriod", "status"];
            oBinding.filter(new Filter({
                filters: aFields.map((sField) => new Filter(sField, FilterOperator.StartsWith, sQuery)),
                and: false
            }));
        },

        onSortLot() {
            this._bSortDescending = !this._bSortDescending;
            this.byId("idBidOverviewTable").getBinding("items")
                .sort(new Sorter("lotRefNo", this._bSortDescending));
        },

        onRowAction(oEvent) {
            const oCtx = oEvent.getSource().getBindingContext("ovw");
            MessageToast.show(`Actions for ${oCtx.getProperty("lotRefNo")} - to be implemented`);
        },

        onExport() {
            const aData = this.getView().getModel("ovw").getProperty("/bids") || [];
            const aCols = [
                { label: "Lot/Reference No.", property: "lotRefNo" },
                { label: "Uploaded On", property: "uploadedOn" },
                { label: "Bidding Period", property: "biddingPeriod" },
                { label: "Invited Dealers", property: "invitedDealers" },
                { label: "Bids Received", property: "bidsReceived" },
                { label: "Status", property: "status" }
            ];
            new Spreadsheet({
                workbook: { columns: aCols },
                dataSource: aData,
                fileName: "Bid_Overview.xlsx"
            }).build().finally(() => { /* no-op */ });
        },

        // ---- Lot details popup (shared fragment) ----
        onLotPress(oEvent) {
            const oLink = oEvent.getSource();
            const oCtx = oLink.getBindingContext("ovw");
            const oRow = oCtx ? oCtx.getObject() : {};
            const sRef = oRow.lotRefNo || oLink.getText();

            this._openLotDialog().then((oDialog) => {
                const oDetail = oDialog.getModel("detail");
                oDetail.setData({
                    busy: true,
                    header: {
                        referenceNo: sRef,
                        biddingPeriod: oRow.biddingPeriod || "",
                        stockType: oRow.stockType || "-",
                        status: oRow.status || "",
                        state: this.formatStatusState(oRow.status),
                        totalInvitedDealers: oRow.invitedDealers,
                        totalBidsReceived: oRow.bidsReceived
                    },
                    items: []
                });
                oDialog.open();
                this._loadLotDetails(sRef, oDetail);
            });
        },

        _openLotDialog() {
            if (!this._pLotDialog) {
                this._pLotDialog = Fragment.load({
                    id: this.getView().getId(),
                    name: "com.itc.dealerportal.view.fragments.StockLotDetails",
                    controller: this
                }).then((oDialog) => {
                    oDialog.setModel(new JSONModel({ busy: false, header: {}, items: [] }), "detail");
                    this.getView().addDependent(oDialog);
                    return oDialog;
                });
            }
            return this._pLotDialog;
        },

        _loadLotDetails(sRef, oDetail) {
            const oDataModel = this.getOwnerComponent().getModel("stockLotOdataModel");

            oDataModel.read("/getAuctionStockLotDetails", {
                urlParameters: { referenceNo: "'" + sRef + "'" },
                success: (oData) => {
                    const oRes = (oData && oData.getAuctionStockLotDetails) || oData || {};
                    const aLots = Array.isArray(oRes.stockLots)
                        ? oRes.stockLots
                        : ((oRes.stockLots && oRes.stockLots.results) || []);
                    const fNum = (v) => (v === null || v === undefined || v === "") ? "" : parseFloat(v);

                    // details API is the fresher source for status and counts
                    const sStatusText = this._getStatusText(oRes.status);
                    oDetail.setProperty("/header/status", sStatusText);
                    oDetail.setProperty("/header/state", this.formatStatusState(sStatusText));
                    oDetail.setProperty("/header/stockType", oRes.stockType || "-");
                    oDetail.setProperty("/header/totalInvitedDealers", oRes.totalInvitedDealers);
                    oDetail.setProperty("/header/totalBidsReceived", oRes.totalBidsReceived);
                    oDetail.setProperty("/items", aLots.map((o) => ({
                        lotNumber: o.lotNumber,
                        machine: o.machine,
                        materialNo: o.materialNo,
                        prod_code: o.prod_code,
                        packing: o.packing,
                        gsm: fNum(o.gsm),
                        width: fNum(o.width),
                        length: fNum(o.length),
                        roll_od: o.roll_od,
                        coreType: o.coreType,
                        age: o.age,
                        net_wt: fNum(o.net_wt),
                        plant: o.plant,
                        sloc: o.sloc,
                        orderId: o.orderId,
                        item: o.item
                    })));
                    oDetail.setProperty("/busy", false);
                },
                error: () => {
                    oDetail.setProperty("/busy", false);
                    MessageToast.show("Unable to load stock lot details");
                }
            });
        },

        onCloseDetails() {
            this._pLotDialog.then((oDialog) => {
                oDialog.close();
            });
        }

    });
});