import { Routes } from "@angular/router";
import { LoginComponent } from "./login.component";
import { ShellComponent } from "./shell.component";
import { HomeComponent } from "./home.component";
import { CaseRegisterComponent } from "./case-register.component";
import { NewCaseComponent } from "./new-case.component";
import { CaseDetailComponent } from "./case-detail.component";
import { ReportsComponent } from "./reports.component";
import { AdminComponent } from "./admin.component";
import { SettingsComponent } from "./settings.component";
import { GuideComponent } from "./guide.component";
import { NotFoundComponent } from "./not-found.component";

export const routes: Routes = [
  { path: "", component: LoginComponent },
  { path: "login", component: LoginComponent },
  {
    path: "",
    component: ShellComponent,
    children: [
      { path: "home", component: HomeComponent },
  { path: "overview", component: HomeComponent },
      { path: "cases", component: CaseRegisterComponent },
      { path: "cases/:id", component: CaseDetailComponent },
      { path: "new-case", component: NewCaseComponent },
      { path: "reports", component: ReportsComponent },
      { path: "admin", component: AdminComponent },
      { path: "settings", component: SettingsComponent },
      { path: "guide", component: GuideComponent },
    ],
  },
  { path: "**", component: NotFoundComponent },
];
