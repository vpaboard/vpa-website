// Venice Pier Association - site configuration.
// This is the ONE file the admin edits once.
window.VPA_CONFIG = {
  // Paste each tab's "Publish to web > CSV" link. Leave "" to use built-in sample data.
  sheets: {
    settings: "https://docs.google.com/spreadsheets/d/e/2PACX-1vSUAn-NIecBLA7WQLF7btSTpFpa1kDD5Utq3vjtmvRjytFgHmWvKAZ1h_fRAXkwPexKlDS_P0vCQ92q/pub?gid=0&single=true&output=csv",
    events: "https://docs.google.com/spreadsheets/d/e/2PACX-1vSUAn-NIecBLA7WQLF7btSTpFpa1kDD5Utq3vjtmvRjytFgHmWvKAZ1h_fRAXkwPexKlDS_P0vCQ92q/pub?gid=1&single=true&output=csv",
    news: "https://docs.google.com/spreadsheets/d/e/2PACX-1vSUAn-NIecBLA7WQLF7btSTpFpa1kDD5Utq3vjtmvRjytFgHmWvKAZ1h_fRAXkwPexKlDS_P0vCQ92q/pub?gid=2&single=true&output=csv",
    board: "https://docs.google.com/spreadsheets/d/e/2PACX-1vSUAn-NIecBLA7WQLF7btSTpFpa1kDD5Utq3vjtmvRjytFgHmWvKAZ1h_fRAXkwPexKlDS_P0vCQ92q/pub?gid=3&single=true&output=csv",
    directory: "https://docs.google.com/spreadsheets/d/e/2PACX-1vSDBDmeUQ8PzaOvGK5AWf4gXGXc239QOCdlbVQ4Ce5ctCN9wtJDHn4K7w5P1EiL8Uj2OLoVarfbOmUU/pub?gid=1572735420&single=true&output=csv"
  },
  applicationEndpoint: "https://script.google.com/macros/s/AKfycbyqr4EwcrnvZ42w1sPscCD2lv7xvSk_CGlosnXNxc1oBXIZnrBYJNTPH9HMtysCk0Q-/exec",   // Google Apps Script web app URL for the membership form
  cacheMinutes: 5
};
