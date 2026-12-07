sap.ui.define([
    "com/itc/dealerportal/utils/formatter"
], (formatter) => {
    "use strict";

    var UNITS = [
        { value: 1e7, suffix: "Cr" },  // 1 Crore  = 1,00,00,000
        { value: 1e5, suffix: "L" },   // 1 Lakh   = 1,00,000
        { value: 1e3, suffix: "K" }    // 1 Thousand
    ];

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
        }
    };
});