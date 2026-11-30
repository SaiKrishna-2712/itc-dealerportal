sap.ui.define([
    "com/itc/dealerportal/controller/BaseController",
    "sap/ui/model/json/JSONModel",
    "sap/ui/core/format/DateFormat",
    "sap/m/MessageToast"

], (Controller, JSONModel, DateFormat, MessageToast) => {
    "use strict";
    
    var TONE = {
        blue: "#bcdcfc",
        green: "#6fcf97",
        tan: "#d6c38f",
        purple: "#b8a3e0"
    };

    function sum(list) {
        return list.reduce(function (total, item) {
            return total + item.value;
        }, 0);
    }

    return Controller.extend("com.itc.dealerportal.controller.Home", {
        onInit() {
            var mAppViewModel = this.getOwnerComponent().getModel("mAppViewModel");
            var sUrl = sap.ui.require.toUrl("com/itc/dealerportal/images/heroBanner.png");
            mAppViewModel.setProperty("/heroBannerImg", 'url("' + sUrl + '")');

             this.getView().setModel(this._buildModel(), "homeDash");
            this._buildModel();

            var oTiles = [
                {
                    "title": "Order Placed",
                    "subtitle": "Senior Consultant, Department Sales & Distribution",
                    "footer": "12% vs last month",
                    "unit": "",
                    "kpivalue": 24,
                    "scale": "k",
                    "color": "Error",
                    "trend": "Up"
                },
                {
                    "title": "Acknowledged",
                    "subtitle": "Subtitle for Activity",
                    "footer": "Current Quarter",
                    "unit": "",
                    "kpivalue": 16,
                    "scale": "",
                    "color": "Error",
                    "trend": "Down"
                },
                {
                    "title": "Order Value",
                    "subtitle": "Approval Needed",
                    "footer": "Current Quarter",
                    "unit": "EUR",
                    "kpivalue": 12,
                    "scale": "",
                    "color": "Error",
                    "trend": "Down"
                }
            ];

            var oApps = [
                {
                    "title": "Order Enquiry",
                    "subtitle": "Open and cleared items",
                    "icon": "sap-icon://document"
                },
                {
                    "title": "Sales Order Entry",
                    "subtitle": "Create and track sales orders",
                    "icon": "sap-icon://cart"
                },
                {
                    "title": "Stock Lot Bidding",
                    "subtitle": "View lots and submit bids",
                    "icon": "sap-icon://search"
                },
                {
                    "title": "Payment",
                    "subtitle": "View lots and submit bids",
                    "icon": "sap-icon://credit-card"
                },
            ];

            var oAodData = [
                    { bucket: "0 - 30 Days", percent: 45, tone: "green", amount: "₹ 0.00" },
                    { bucket: "31 - 60 Days", percent: 40, tone: "orange", amount: "₹ 24,481" },
                    { bucket: "61 - 90 Days", percent: 85, tone: "orange", amount: "₹ 0.00" },
                    { bucket: "90 Days & Above", percent: 70, tone: "red", amount: "₹ 49,854,341" }
                ];

            var oDispatchData = [
                    { label: "Dispatch Created", value: 86 },
                    { label: "Dispatched", value: 72 },
                    { label: "In Transit", value: 58 },
                    { label: "Delivered", value: 54 }
                ];
            mAppViewModel.setProperty("/aging", oAodData);
            mAppViewModel.setProperty("/apps", oApps);
            mAppViewModel.setProperty("/tiles", oTiles);
            mAppViewModel.setProperty("/dispatch", oDispatchData);
        },

         _buildModel: function () {
            var orderStatus = [
                { label: "Open", value: 129, tone: "blue" },
                { label: "Acknowledged", value: 59, tone: "green" },
                { label: "In Dispatch", value: 40, tone: "tan" },
                { label: "Delivered", value: 20, tone: "purple" }
            ];
            var bidStatus = [
                { label: "Applications Received", value: 17, tone: "blue" },
                { label: "Under Review", value: 10, tone: "green" },
                { label: "Approved / Won", value: 6, tone: "tan" },
                { label: "Rejected", value: 4, tone: "purple" }
            ];

            return new JSONModel({
                greeting: "Hello",
                userName: "Alain Chevallier",
                personaTitle: "Dealer Persona Dashboard",
                today: DateFormat.getDateInstance({ pattern: "EEEE, MMM d, yyyy" }).format(new Date()),

                sales: [
                    { label: "Order Placed", value: "24", sub: "12% vs last month", trend: "down" },
                    { label: "Acknowledged", value: "16", sub: "89% of orders", trend: "none" },
                    { label: "Order Value", value: "₹34L", sub: "18% vs last month", trend: "up" }
                ],
                stock: [
                    { label: "Active Bids", value: "24", sub: "Close in next 24 hours", trend: "none" },
                    { label: "Your Bids", value: "5", sub: "Across active lots", trend: "none" },
                    { label: "Winning Bids", value: "1", sub: "Across active lots", trend: "none" }
                ],
                finance: [
                    { label: "Open Invoices", value: "24", sub: "12% vs last month", trend: "down" },
                    { label: "Due in Next 7 Days", value: "7", sub: "18% vs last month", trend: "up" },
                    { label: "Pending Payments", value: "3", sub: "18% vs last month", trend: "up" }
                ],

                apps: [
                    { icon: "sap-icon://sales-order", title: "Order Enquiry", subtitle: "Open and cleared items", route: "orderEnquiry" },
                    { icon: "sap-icon://cart", title: "Sales Order Entry", subtitle: "Create and track sales orders", route: "salesOrderEntry" },
                    { icon: "sap-icon://target-group", title: "Stock Lot Bidding", subtitle: "View lots and submit bids", route: "stockLotBidding" },
                    { icon: "sap-icon://credit-card", title: "Payment", subtitle: "View lots and submit bids", route: "payment" }
                ],

                // percent = bar length (0-100), tone = green | orange | red
                aging: [
                    { bucket: "0 - 30 Days", percent: 45, tone: "green", amount: "₹ 0.00" },
                    { bucket: "31 - 60 Days", percent: 40, tone: "orange", amount: "₹ 24,481" },
                    { bucket: "61 - 90 Days", percent: 85, tone: "orange", amount: "₹ 0.00" },
                    { bucket: "90 Days & Above", percent: 70, tone: "red", amount: "₹ 49,854,341" }
                ],

                dispatch: [
                    { label: "Dispatch Created", value: 86 },
                    { label: "Dispatched", value: 72 },
                    { label: "In Transit", value: 58 },
                    { label: "Delivered", value: 54 }
                ],

                orderStatus: orderStatus,
                orderTotal: sum(orderStatus),
                bidStatus: bidStatus,
                bidTotal: sum(bidStatus)
            });

        }
    });
});