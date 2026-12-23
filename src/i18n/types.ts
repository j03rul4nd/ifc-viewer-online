import type enCommon from '../locales/en/common.json';
import type enToolbar from '../locales/en/toolbar.json';
import type enValidation from '../locales/en/validation.json';
import type enViewer from '../locales/en/viewer.json';
import type enSidebar from '../locales/en/sidebar.json';
import type enLanding from '../locales/en/landing.json';
import type enMeasurement from '../locales/en/measurement.json';
import type enEditor from '../locales/en/editor.json';
import type enErrors from '../locales/en/errors.json';
import type enToasts from '../locales/en/toasts.json';
import type enTree from '../locales/en/tree.json';
import type enBlog from '../locales/en/blog.json';
import type enGeo from '../locales/en/geo.json';
import type enSolar from '../locales/en/solar.json';
import type enTour from '../locales/en/tour.json';
import type enMeeting from '../locales/en/meeting.json';
import type enClient from '../locales/en/client.json';
import type enIds from '../locales/en/ids.json';
import type enEir from '../locales/en/eir.json';
import type enInvite from '../locales/en/invite.json';
import type enCapture from '../locales/en/capture.json';
import type enVerify from '../locales/en/verify.json';
import type enPro from '../locales/en/pro.json';
import type enPointCloud from '../locales/en/pointcloud.json';
import type enMesh from '../locales/en/mesh.json';
import type enLidar from '../locales/en/lidar.json';
import type enAddmedia from '../locales/en/addmedia.json';
import type enLayers from '../locales/en/layers.json';
import type enVideo from '../locales/en/video.json';
import type enDrawings from '../locales/en/drawings.json';
import type enLoading from '../locales/en/loading.json';
import type enCompare from '../locales/en/compare.json';
import type enHoneyCompare from '../locales/en/honey-compare.json';
import type enHoneySend from '../locales/en/honey-send.json';
import type enHoneyJobs from '../locales/en/honey-jobs.json';
import type enSite from '../locales/en/site.json';
import type enAutofixGeo from '../locales/en/autofix-geo.json';
import type enAutofixProxy from '../locales/en/autofix-proxy.json';
import type enAutofixQto from '../locales/en/autofix-qto.json';
import type enContextWhy from '../locales/en/context-why.json';
import type enProject from '../locales/en/project.json';
import type enSearch from '../locales/en/search.json';
import type enBilling from '../locales/en/billing.json';

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'common';
    resources: {
      common: typeof enCommon;
      toolbar: typeof enToolbar;
      validation: typeof enValidation;
      viewer: typeof enViewer;
      sidebar: typeof enSidebar;
      landing: typeof enLanding;
      measurement: typeof enMeasurement;
      editor: typeof enEditor;
      errors: typeof enErrors;
      toasts: typeof enToasts;
      tree: typeof enTree;
      blog: typeof enBlog;
      geo: typeof enGeo;
      ids: typeof enIds;
      eir: typeof enEir;
      invite: typeof enInvite;
      capture: typeof enCapture;
      solar: typeof enSolar;
      tour: typeof enTour;
      meeting: typeof enMeeting;
      client: typeof enClient;
      verify: typeof enVerify;
      pro: typeof enPro;
      pointcloud: typeof enPointCloud;
      mesh: typeof enMesh;
      lidar: typeof enLidar;
      addmedia: typeof enAddmedia;
      layers: typeof enLayers;
      video: typeof enVideo;
      drawings: typeof enDrawings;
      loading: typeof enLoading;
      compare: typeof enCompare;
      'honey-compare': typeof enHoneyCompare;
      'honey-send': typeof enHoneySend;
      'honey-jobs': typeof enHoneyJobs;
      site: typeof enSite;
      'autofix-geo': typeof enAutofixGeo;
      'autofix-proxy': typeof enAutofixProxy;
      'autofix-qto': typeof enAutofixQto;
      // Lazy (E-CONTEXT): never bundled, loaded after context detection.
      'context-why': typeof enContextWhy;
      // Lazy (E-PROJECT): loaded only with 2+ models.
      project: typeof enProject;
      // Lazy: loaded with the search box, the first time it opens.
      search: typeof enSearch;
      // Lazy (T-490): loaded with /billing/return.
      billing: typeof enBilling;
    };
  }
}
