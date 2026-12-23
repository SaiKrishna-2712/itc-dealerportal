module.exports = async function () {
    return function (req, res) {
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({
            "firstname": "Sai Krishna",
            "lastname": "Reddy",
            "email": "saikrishna.reddy@incture.com",
            "name": "saikrishna.reddy@incture.com",
            "scopes": [
                "openid",
                "user_attributes"
            ],
            "user_uuid": [
                "83633f26-7f63-46c2-9fe3-53dfbfe9ed5e"
            ],
            "sap_id_type": [
                "user"
            ],
            "Division": [
                "CPP"
            ],
            "sap_scope": [
                "email profile"
            ]
        }));
    };
};