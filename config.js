// Settings for this copy of the app. The client ID is public (it is not a secret).
window.GYM_CONFIG = {
  clientId: "540297267904-dg1ugvr07lucp8d33gu139k73srqg3tl.apps.googleusercontent.com",
  redirectUri: "https://lemizalifts.github.io/gym-log/",
  sheetId: "1sBC_VKar7W9KgpwbaoNog4CvIOmywQFQ8mb3pok0b68",
  // BS6: Google Picker key. Public by design: Google limits it to lemizalifts.github.io and to the Picker API only.
  pickerKey: "AIzaSyCT-dkbbvR0mqWt98rfwMsCpt9BcWv1jGY",
  version: "1.283.10",
  // Demo library: one Google Sheet (tab "Demos") that lists every shared demo clip. Anyone with the link can view it;
  // only the owner and the coaches the owner adds as editors can write. Empty = no library.
  demoLib: "1PhV47nKNYQ4XcM9Za-opDWc4tEBZWHrevZYxaMCxxv0",
  // Trial feedback: a Google Form the owner made (Note, Kind, Screen, Version, When, Name as short-answer questions).
  // id = the long id in the form's /d/e/<id>/viewform link; entries = entry.<n> names in this order: when, version, screen, kind, note, name.
  feedbackForm: { id: "1FAIpQLSfzVc8FYSiKZl-bFrOnYT1WsoNK8iX-BRED4ZkWodRGW04Zew", entries: ["entry.1533243561", "entry.432235491", "entry.1113937583", "entry.866719734", "entry.843062622", "entry.192226022"] }
};
