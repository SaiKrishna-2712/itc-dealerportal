sap.ui.define([
    "sap/m/ComboBox"
], function (ComboBox) {
    "use strict";

    return ComboBox.extend("com.itc.dealerportal.control.ClaimsComboBox", {
        renderer: {},

        configPicker: function (oPicker) {
            ComboBox.prototype.configPicker.apply(this, arguments);
            if (oPicker.isA("sap.m.Popover")) {
                oPicker.setContentWidth("16rem");
                oPicker.setContentHeight("12rem");
                oPicker.setHorizontalScrolling(false);
                oPicker.setVerticalScrolling(true);
                oPicker.addStyleClass("dpClaimsDropdownPopup");
            }
        },

        getDropdownSettings: function () {
            return Object.assign({}, ComboBox.prototype.getDropdownSettings.apply(this, arguments), {
                contentHeight: "12rem",
                contentWidth: "16rem",
                horizontalScrolling: false,
                verticalScrolling: true
            });
        }
    });
});
