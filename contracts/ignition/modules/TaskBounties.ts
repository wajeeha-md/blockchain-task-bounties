import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

export default buildModule("TaskBountiesModule", (m) => {
  const taskBounties = m.contract("TaskBounties");
  return { taskBounties };
});

