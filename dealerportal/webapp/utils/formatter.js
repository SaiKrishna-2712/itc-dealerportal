sap.ui.define([
    "com/itc/dealerportal/utils/formatter",
    "sap/ui/core/format/DateFormat"
], (formatter, DateFormat) => {
    "use strict";

    var UNITS = [
        { value: 1e7, suffix: "Cr" },  // 1 Crore  = 1,00,00,000
        { value: 1e5, suffix: "L" },   // 1 Lakh   = 1,00,000
        { value: 1e3, suffix: "K" }    // 1 Thousand
    ];

    const fnAmount = (vValue) => {
        if (vValue === null || vValue === undefined || vValue === "") {
            return "";
        }
        return Number(vValue).toLocaleString("en-US", {
            minimumFractionDigits: 0,
            maximumFractionDigits: 2
        });
    };

    return {
        /**
         * 12345678  -> "1.23 Cr"
         * 234567    -> "2.35 L"
         * 4500      -> "4.5 K"
         * 950       -> "950"
         * @param {number|string} vValue  value to format
         * @param {number} [iDecimals=2]  max decimals (trailing zeros are dropped)
         */
        formatIndianShort: function (vValue, iDecimals) {
            if (vValue === null || vValue === undefined || vValue === "") {
                return "";
            }
            var fNum = Number(vValue);
            if (!isFinite(fNum)) {
                return "";
            }

            var iDec = iDecimals === undefined ? 2 : iDecimals;
            var sSign = fNum < 0 ? "-" : "";
            var fAbs = Math.abs(fNum);

            for (var i = 0; i < UNITS.length; i++) {
                if (fAbs >= UNITS[i].value) {
                    var fScaled = Number((fAbs / UNITS[i].value).toFixed(iDec));

                    // Rounding can push the value into the next unit,
                    // e.g. 9,999,999 -> "100 L", which should be "1 Cr"
                    if (i > 0 && fScaled * UNITS[i].value >= UNITS[i - 1].value) {
                        var fUp = Number((fAbs / UNITS[i - 1].value).toFixed(iDec));
                        return sSign + fUp + " " + UNITS[i - 1].suffix;
                    }
                    return sSign + fScaled + " " + UNITS[i].suffix;
                }
            }

            // below 1,000
            var fSmall = Number(fAbs.toFixed(iDec));
            return fSmall >= 1000 ? sSign + "1 K" : sSign + fSmall;
        },

        getCurrentDate: function () {
            const oDate = new Date();

            return oDate.toLocaleDateString("en-US", {
                weekday: "long",
                month: "long",
                day: "numeric",
                year: "numeric"
            });
        },

        isLockActive: function (sEndDateTime) {
            if (!sEndDateTime) {
                return false;
            }

            // OData V2 date format: /Date(1797834250000+0000)/
            var aMatch = sEndDateTime.match(/\/Date\((\d+)/);

            if (!aMatch) {
                return false;
            }

            var oEndDate = new Date(parseInt(aMatch[1], 10));
            var oCurrentDate = new Date();

            return oEndDate > oCurrentDate;
        },

        formatDateDDMMMYYYY: function (sDate) {

            if (!sDate) {
                return "";
            }


            return DateFormat.getDateInstance({pattern: "dd-MMM-yyyy"}).format(sDate);
        },

        formatDateTime: function (sDateTime) {
            if (!sDateTime) {
                return "";
            }

            var oDate;

            // Case 1: Already a JavaScript Date object
            if (sDateTime instanceof Date) {
                oDate = sDateTime;
            }
            // Case 2: OData V2 format: /Date(1797834250000+0000)/
            else if (typeof sDateTime === "string") {
                var aMatch = sDateTime.match(/\/Date\((\d+)/);

                if (aMatch) {
                    oDate = new Date(parseInt(aMatch[1], 10));
                } else {
                    // Try normal date string
                    oDate = new Date(sDateTime);
                }
            }

            // Invalid date
            if (!oDate || isNaN(oDate.getTime())) {
                return "";
            }

            return oDate.toLocaleString("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
                hour12: true
            });
        },

        amount: fnAmount,

        rupee(vValue) {
            const sValue = fnAmount(vValue);
            return sValue ? "₹ " + sValue : "";
        },

        overdueState(vValue) {
            return Number(vValue) !== 0 ? "Error" : "None";
        },

        amountIN(vValue) {
            if (vValue === null || vValue === undefined || vValue === "") {
                return "";
            }
            return Number(vValue).toLocaleString("en-IN", { maximumFractionDigits: 2 });
        },

        rupeeIN(vValue) {
            const sValue = vValue === null || vValue === undefined || vValue === ""
                ? ""
                : Number(vValue).toLocaleString("en-IN", { maximumFractionDigits: 2 });
            return sValue ? "₹" + sValue : "";
        },

        statusState(sStatus) {
            return {
                Approved: "Success",
                Paid: "Success",
                Pending: "Warning",
                Open: "Warning",
                Rejected: "Error",
                Overdue: "Error"
            }[sStatus] || "None";
        },

        invoiceStatusIcon(sStatus) {
            return {
                Paid: "sap-icon://sys-enter-2",
                Open: "sap-icon://pending",
                Overdue: "sap-icon://error"
            }[sStatus] || "";
        }
    };
});