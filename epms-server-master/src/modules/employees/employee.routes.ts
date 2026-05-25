import { Router } from 'express';
import { employeeController } from './employee.controller';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import { createEmployeeSchema, updateEmployeeSchema } from './employee.schema';

const router = Router();

router.use(authenticate);

router.get('/', authorize('admin', 'manager'), employeeController.getAll);
router.post('/', authorize('admin'), validate(createEmployeeSchema), employeeController.create);
router.get('/:id', employeeController.getById);
router.put('/:id', authorize('admin', 'manager'), validate(updateEmployeeSchema), employeeController.update);

export default router;
