sap.ui.define([
    "com/itc/dealerportal/controller/BaseController",
    "sap/ui/Device",
    "sap/m/MessageToast",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/core/BusyIndicator",
    "sap/ui/core/format/DateFormat",
    "sap/ui/core/Locale",
    "sap/ui/core/Fragment",
    "sap/ui/export/Spreadsheet",
    "sap/ui/export/library"
], (BaseController, Device, MessageToast, JSONModel, Filter, FilterOperator, BusyIndicator, DateFormat, Locale, Fragment, Spreadsheet, exportLibrary) => {
    "use strict";

    var EdmType = exportLibrary.EdmType;

    return BaseController.extend("com.itc.dealerportal.controller.StockLotDashboard", {

        onInit() {
            var oDashboardModel = new JSONModel();
            this.getView().setModel(oDashboardModel, "dash");

            this.getRouter().getRoute("RouteStockLotDashboard")
                .attachPatternMatched(this._onRouteMatched, this);
        },

        _onRouteMatched: function () {
            // this._loadDashboard();
            this.getDashboardData();
        },

        getDashboardData: function () {
            var that = this;
            var oDataModel = this.getOwnerComponent().getModel("stockLotOdataModel");
            var oAuthorizationModel = this.getOwnerComponent().getModel("authorizationModel");
            var sErp = oAuthorizationModel.getProperty("/selectedErp");
            var oDashboardModel = this.getView().getModel("dash");
            var sUrl = "/getstocklotdashboard";

            oDataModel.read(sUrl, {
                headers: {
                    "x-erp": sErp
                },
                success: function (oData) {

                    console.log(oData);
                    that._processDashboardData(oData, oDashboardModel);
                },
                error: function (oError) {
                    MessageToast.show("Unable to load dashboard data");
                }
            });
        },

        _processDashboardData: function (oData, oDashboardModel) {
            var oResult = (oData && oData.getstocklotdashboard) || {};
            var aStatusCounts = oResult.statusCounts || [];
            var aAuctions = oResult.auctions || [];

            // Keep the raw API response for the Excel export
            this._oExportData = {
                summary: {
                    totalBiddings: oResult.totalBiddings || 0,
                    openForBidding: oResult.openForBidding || 0,
                    uploadedAuctions: oResult.uploadedAuctions || 0,
                    closedAuctions: oResult.closedAuctions || 0
                },
                auctions: aAuctions
            };

            // { "OPEN": 1, ... }
            var mCounts = aStatusCounts.reduce(function (mAcc, oItem) {
                mAcc[oItem.status] = oItem.count;
                return mAcc;
            }, {});

            var aKPI = [
                { key: "totalBiddings", label: "Total Biddings", value: oResult.totalBiddings || 0, tone: "total" },
                { key: "openForBidding", label: "Open for Bidding", value: oResult.openForBidding || 0, tone: "open" },
                { key: "completed", label: "Completed", value: oResult.closedAuctions || 0, tone: "done" },
                // Not a field in the response; "SO_CREATED" is an assumed status code
                { key: "soCreated", label: "SO Created", value: mCounts.SO_CREATED || 0, tone: "so" }
            ];

            var oDateFormat = DateFormat.getDateInstance({ pattern: "dd MMM yyyy" }, new Locale("en-US"));
            var oDateTimeFormat = DateFormat.getDateTimeInstance({ pattern: "dd MMM yyyy, hh:mm a" }, new Locale("en-US"));

            var aRows = aAuctions.map(function (oAuction) {
                return {
                    lotNo: oAuction.referenceNo,
                    stockType: oAuction.stockType,
                    uploadedOn: this._formatServiceDate(oAuction.uploadedAt, oDateFormat),
                    biddingStart: this._formatServiceDate(oAuction.startDateTime, oDateTimeFormat),
                    biddingEnd: this._formatServiceDate(oAuction.validityEndDateTime, oDateTimeFormat),
                    invitedDealers: oAuction.invitedDealersCount || 0,
                    bidsReceived: oAuction.bidsReceived || 0,
                    status: this._getStatusText(oAuction.status)
                };
            }, this);

            oDashboardModel.setProperty("/dashboardKPI", aKPI);
            oDashboardModel.setProperty("/dashboardAuctions", aRows);
        },

        // Converts "/Date(1796809817068+0000)/" (or a Date object) to display text
        _formatServiceDate: function (vDate, oFormat) {
            if (!vDate) {
                return "";
            }
            if (vDate instanceof Date) {
                return oFormat.format(vDate);
            }
            var aMatch = /\/Date\((-?\d+)/.exec(vDate);
            return aMatch ? oFormat.format(new Date(Number(aMatch[1]))) : "";
        },

        // Converts "/Date(1796809817068+0000)/" (or a Date object) to a JS Date for Excel
        _toDate: function (vDate) {
            if (!vDate) {
                return null;
            }
            if (vDate instanceof Date) {
                return vDate;
            }
            var aMatch = /\/Date\((-?\d+)/.exec(vDate);
            return aMatch ? new Date(Number(aMatch[1])) : null;
        },

        _getStatusText: function (sStatus) {
            // Only "OPEN" appears in the sample; confirm the other codes with the backend
            var mStatus = {
                OPEN: "Open",
                SUBMITTED: "Submitted",
                CLOSED: "Closed",
                UNDER_EVALUATION: "Under Evaluation",
                SO_CREATED: "SO Created",
                COMPLETED: "Completed"
            };
            return mStatus[sStatus] || sStatus || "";
        },

        // TODO: adjust field names once the real response is known
        _mapDashboard: function (oData, aTiles) {
            var oRes = (oData && (oData.getstocklotdashboard || (oData.results && oData.results[0]))) || oData || {};
            return (aTiles || []).map(function (oTile) {
                return Object.assign({}, oTile, {
                    value: oRes[oTile.key] !== undefined ? oRes[oTile.key] : oTile.value
                });
            });
        },

        formatStatusState: function (sStatus) {
            switch (sStatus) {
                case "Open":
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

        onSearch: function (oEvent) {
            var sQuery = (oEvent.getParameter("query") !== undefined
                ? oEvent.getParameter("query")
                : oEvent.getParameter("newValue")) || "";
            var aFilters = sQuery
                ? [new Filter("lotNo", FilterOperator.StartsWith, sQuery)]
                : [];
            this.byId("stockLotTable").getBinding("items").filter(aFilters);
        },

        onCreateStockLot: function () {
            this.getRouter().navTo("RouteCreateStockLot");
        },

        onLotPress: function (oEvent) {
            var oLink = oEvent.getSource();
            var oCtx = oLink.getBindingContext("dash");
            var oRow = oCtx ? oCtx.getObject() : {};
            var sRef = oRow.lotNo || oLink.getText();

            this._openLotDialog().then(function (oDialog) {
                var oDetail = oDialog.getModel("detail");
                oDetail.setData({
                    busy: true,
                    header: {
                        referenceNo: sRef,
                        biddingPeriod: (oRow.biddingStart || "") + " - " + (oRow.biddingEnd || ""),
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
            }.bind(this));
        },

        _openLotDialog: function () {
            if (!this._pLotDialog) {
                this._pLotDialog = Fragment.load({
                    id: this.getView().getId(),
                    name: "com.itc.dealerportal.view.fragments.StockLotDetails",
                    controller: this
                }).then(function (oDialog) {
                    oDialog.setModel(new JSONModel({ busy: false, header: {}, items: [] }), "detail");
                    this.getView().addDependent(oDialog);
                    return oDialog;
                }.bind(this));
            }
            return this._pLotDialog;
        },

        _loadLotDetails: function (sRef, oDetail) {
            var oDataModel = this.getOwnerComponent().getModel("stockLotOdataModel");
            var oAuthorizationModel = this.getOwnerComponent().getModel("authorizationModel");
            var sErp = oAuthorizationModel.getProperty("/selectedErp");

            oDataModel.read("/getAuctionStockLotDetails", {
                headers: {
                    "x-erp": sErp
                },
                urlParameters: { referenceNo: "'" + sRef + "'" },
                success: function (oData) {
                    var oRes = (oData && oData.getAuctionStockLotDetails) || oData || {};
                    var aLots = Array.isArray(oRes.stockLots) ? oRes.stockLots : ((oRes.stockLots && oRes.stockLots.results) || []);
                    var fNum = function (v) {
                        return (v === null || v === undefined || v === "") ? "" : parseFloat(v);
                    };

                    oDetail.setProperty("/header/stockType", oRes.stockType || "-");
                    oDetail.setProperty("/header/totalInvitedDealers", oRes.totalInvitedDealers);
                    oDetail.setProperty("/header/totalBidsReceived", oRes.totalBidsReceived);
                    oDetail.setProperty("/items", aLots.map(function (o) {
                        return {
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
                        };
                    }));
                    oDetail.setProperty("/busy", false);
                },
                error: function () {
                    oDetail.setProperty("/busy", false);
                    MessageToast.show("Unable to load stock lot details");
                }
            });
        },

        onCloseDetails: function () {
            this._pLotDialog.then(function (oDialog) {
                oDialog.close();
            });
        },

        // Exports the getstocklotdashboard API response to Excel
        onExport: function () {
            var oData = this._oExportData;
            var aAuctions = (oData && oData.auctions) || [];

            if (!aAuctions.length) {
                MessageToast.show("No data available to export");
                return;
            }

            var oSummary = oData.summary;

            // One row per auction, with the summary fields from the API on every row
            var aRows = aAuctions.map(function (oAuction) {
                return {
                    totalBiddings: oSummary.totalBiddings,
                    openForBidding: oSummary.openForBidding,
                    uploadedAuctions: oSummary.uploadedAuctions,
                    closedAuctions: oSummary.closedAuctions,
                    referenceNo: oAuction.referenceNo,
                    uploadedAt: this._toDate(oAuction.uploadedAt),
                    startDateTime: this._toDate(oAuction.startDateTime),
                    validityEndDateTime: this._toDate(oAuction.validityEndDateTime),
                    stockType: oAuction.stockType || "",
                    invitedDealersCount: oAuction.invitedDealersCount,
                    bidsReceived: oAuction.bidsReceived,
                    status: oAuction.status
                };
            }, this);

            var aColumns = [
                { label: "Total Biddings", property: "totalBiddings", type: EdmType.Number },
                { label: "Open For Bidding", property: "openForBidding", type: EdmType.Number },
                { label: "Uploaded Auctions", property: "uploadedAuctions", type: EdmType.Number },
                { label: "Closed Auctions", property: "closedAuctions", type: EdmType.Number },
                { label: "Reference No", property: "referenceNo", type: EdmType.String },
                { label: "Uploaded At", property: "uploadedAt", type: EdmType.DateTime, utc: false },
                { label: "Start Date Time", property: "startDateTime", type: EdmType.DateTime, utc: false },
                { label: "Validity End Date Time", property: "validityEndDateTime", type: EdmType.DateTime, utc: false },
                { label: "Stock Type", property: "stockType", type: EdmType.String },
                { label: "Invited Dealers Count", property: "invitedDealersCount", type: EdmType.Number },
                { label: "Bids Received", property: "bidsReceived", type: EdmType.Number },
                { label: "Status", property: "status", type: EdmType.String }
            ];

            var oSheet = new Spreadsheet({
                workbook: { columns: aColumns, context: { sheetName: "Stock Lot Dashboard" } },
                dataSource: aRows,
                fileName: "StockLotDashboard.xlsx"
            });

            oSheet.build()
                .then(function () {
                    MessageToast.show("Export completed");
                })
                .catch(function (oError) {
                    MessageToast.show("Export failed");
                    console.error(oError);
                })
                .finally(function () {
                    oSheet.destroy();
                });
        }
    });
});