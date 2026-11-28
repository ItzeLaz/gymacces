import * as privacyNoticeService from '../services/privacyNotice.service.js';
import { sendData } from '../utils/response.js';

export async function getCurrent(req, res) {
  sendData(res, await privacyNoticeService.getCurrentNotice());
}
