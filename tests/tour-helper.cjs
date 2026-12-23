// Tests of other features should use the same dismissal control as a visitor.
// Only handle the two feature tours. The setup and main tours have separate tests.
module.exports=async function skipFeatureTours(page,root=page){
 const dialog=root.locator('#tour[data-feature][open]');
 await page.addLocatorHandler(dialog,async()=>dialog.getByRole('button',{name:'Skip tour'}).click());
};
