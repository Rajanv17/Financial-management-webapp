import { Router } from "express";
import {
  createInvestment,
  fetchInvestments,
  fetchInvestmentHoldings,
  updateInvestmentPrice,
  archiveInvestment,
  restoreInvestment,
  fetchInvestmentTrades,
  createInvestmentTrade,
  deleteInvestmentTrade,
} from "../controllers/index";
import { verifyJWT } from "../middlewares/index";

const router = Router();

router.use(verifyJWT);

router.route("/holdings").get(fetchInvestmentHoldings);
router.route("/transactions/:id").delete(deleteInvestmentTrade);
router.route("/").post(createInvestment).get(fetchInvestments);

router.route("/:id").delete(archiveInvestment);
router.route("/:id/restore").patch(restoreInvestment);
router.route("/:id/price").patch(updateInvestmentPrice);
router
  .route("/:id/transactions")
  .get(fetchInvestmentTrades)
  .post(createInvestmentTrade);

export default router;
