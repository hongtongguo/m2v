import { access, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { PositionedFlowchart } from '../shared/types.js';
import { VsdxWriteError } from '../shared/errors.js';
import { buildVisioModel } from './build-visio-model.js';
import { packagePaths } from './package-paths.js';
import { buildPageXml } from './save-page-xml.js';
import { validateVsdxPackage } from './validate-vsdx-package.js';
import { zipVsdx } from './zip-vsdx.js';

export async function writeVsdx(options: {
  positioned: PositionedFlowchart;
  templatePath: string;
  outputPath: string;
  debugDir?: string;
}): Promise<void> {
  try {
    await access(options.templatePath);
  } catch (error) {
    throw new VsdxWriteError(`template not found: ${options.templatePath}`, { cause: error });
  }

  try {
    const model = buildVisioModel(options.positioned);
    const pageXml = buildPageXml(model);
    const files = new Map<string, string>();
    files.set(packagePaths.contentTypes, contentTypesXml());
    files.set(packagePaths.rootRels, rootRelsXml());
    files.set(packagePaths.document, documentXml(model.page.width, model.page.height));
    files.set(packagePaths.documentRels, documentRelsXml());
    files.set(packagePaths.masters, mastersXml());
    files.set(packagePaths.mastersRels, mastersRelsXml());
    files.set(packagePaths.master1, master1Xml());
    files.set(packagePaths.pages, pagesXml(model.page.width, model.page.height));
    files.set(packagePaths.pagesRels, pagesRelsXml());
    files.set(packagePaths.page1Rels, page1RelsXml());
    files.set(packagePaths.page1, pageXml);
    files.set(packagePaths.windows, windowsXml());
    files.set('docProps/core.xml', coreXml());
    files.set('docProps/app.xml', appXml());
    files.set('docProps/custom.xml', customXml());

    await zipVsdx(files, options.outputPath);
    await validateVsdxPackage(
      options.outputPath,
      options.positioned.nodes.length + options.positioned.edges.length,
    );

    if (options.debugDir) {
      await mkdir(options.debugDir, { recursive: true });
      await writeFile(
        path.join(options.debugDir, 'visio-model.json'),
        `${JSON.stringify(model, null, 2)}\n`,
      );
      await writeFile(path.join(options.debugDir, 'page1.xml'), pageXml);
    }
  } catch (error) {
    if (error instanceof VsdxWriteError) {
      throw error;
    }
    throw new VsdxWriteError(error instanceof Error ? error.message : String(error), {
      cause: error,
    });
  }
}

function contentTypesXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Override PartName="/visio/document.xml" ContentType="application/vnd.ms-visio.drawing.main+xml"/>
  <Override PartName="/visio/masters/masters.xml" ContentType="application/vnd.ms-visio.masters+xml"/>
  <Override PartName="/visio/pages/pages.xml" ContentType="application/vnd.ms-visio.pages+xml"/>
  <Override PartName="/visio/pages/page1.xml" ContentType="application/vnd.ms-visio.page+xml"/>
  <Override PartName="/visio/windows.xml" ContentType="application/vnd.ms-visio.windows+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
  <Override PartName="/docProps/custom.xml" ContentType="application/vnd.openxmlformats-officedocument.custom-properties+xml"/>
</Types>`;
}

function rootRelsXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.microsoft.com/visio/2010/relationships/document" Target="visio/document.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
  <Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/custom-properties" Target="docProps/custom.xml"/>
</Relationships>`;
}

function documentRelsXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.microsoft.com/visio/2010/relationships/masters" Target="masters/masters.xml"/>
  <Relationship Id="rId2" Type="http://schemas.microsoft.com/visio/2010/relationships/pages" Target="pages/pages.xml"/>
  <Relationship Id="rId3" Type="http://schemas.microsoft.com/visio/2010/relationships/windows" Target="windows.xml"/>
</Relationships>`;
}

function documentXml(width: number, height: number): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<VisioDocument xmlns="http://schemas.microsoft.com/office/visio/2012/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xml:space="preserve">
  <DocumentSettings TopPage="0" DefaultTextStyle="0" DefaultLineStyle="0" DefaultFillStyle="0" DefaultGuideStyle="0">
    <GlueSettings>9</GlueSettings>
    <SnapSettings>65847</SnapSettings>
  </DocumentSettings>
  <Colors>
    <ColorEntry IX="0" RGB="#000000"/>
    <ColorEntry IX="1" RGB="#FFFFFF"/>
  </Colors>
  <FaceNames>
    <FaceName NameU="Arial" UnicodeRanges="0" CharSets="0" Panose="0" Flags="0"/>
  </FaceNames>
  <StyleSheets>
    <StyleSheet ID="0" NameU="No Style" Name="No Style">
      <Cell N="LineWeight" V="0.0139"/>
      <Cell N="LineColor" V="0"/>
      <Cell N="LinePattern" V="1"/>
      <Cell N="FillForegnd" V="1"/>
      <Cell N="FillPattern" V="1"/>
      <Cell N="VerticalAlign" V="1"/>
    </StyleSheet>
  </StyleSheets>
</VisioDocument>`;
}

function pagesXml(width: number, height: number): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Pages xmlns="http://schemas.microsoft.com/office/visio/2012/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xml:space="preserve">
  <Page ID="0" NameU="Page-1" Name="Page-1" ViewScale="1" ViewCenterX="${width / 2}" ViewCenterY="${height / 2}">
    <PageSheet LineStyle="0" FillStyle="0" TextStyle="0">
      <Cell N="PageWidth" V="${width}"/>
      <Cell N="PageHeight" V="${height}"/>
      <Cell N="PageScale" V="1"/>
      <Cell N="DrawingScale" V="1"/>
      <Cell N="DrawingResizeType" V="1"/>
    </PageSheet>
    <Rel r:id="rId1"/>
  </Page>
</Pages>`;
}

function pagesRelsXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.microsoft.com/visio/2010/relationships/page" Target="page1.xml"/>
</Relationships>`;
}

function mastersXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Masters xmlns="http://schemas.microsoft.com/office/visio/2012/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xml:space="preserve">
  <Master ID="2" NameU="Dynamic connector" Name="Dynamic connector" IsCustomNameU="1" IsCustomName="1" MatchByName="1" UniqueID="{002A9508-0000-0000-8E40-00608CF305B2}" BaseID="{F7290A45-E3AD-11D2-AE4F-006008C9F5A9}" MasterType="0">
    <PageSheet LineStyle="0" FillStyle="0" TextStyle="0">
      <Cell N="PageWidth" V="3.937"/>
      <Cell N="PageHeight" V="3.937"/>
      <Cell N="DrawingResizeType" V="0"/>
    </PageSheet>
    <Rel r:id="rId1"/>
  </Master>
</Masters>`;
}

function mastersRelsXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.microsoft.com/visio/2010/relationships/master" Target="master1.xml"/>
</Relationships>`;
}

function master1Xml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<MasterContents xmlns="http://schemas.microsoft.com/office/visio/2012/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xml:space="preserve">
  <Shapes>
    <Shape ID="5" OriginalID="0" Type="Shape" LineStyle="0" FillStyle="0" TextStyle="0">
      <Cell N="PinX" V="0.5" F="GUARD((BeginX+EndX)/2)"/>
      <Cell N="PinY" V="0.5" F="GUARD((BeginY+EndY)/2)"/>
      <Cell N="Width" V="1" F="GUARD(EndX-BeginX)"/>
      <Cell N="Height" V="1" F="GUARD(EndY-BeginY)"/>
      <Cell N="LocPinX" V="0.5" F="GUARD(Width*0.5)"/>
      <Cell N="LocPinY" V="0.5" F="GUARD(Height*0.5)"/>
      <Cell N="BeginX" V="0"/>
      <Cell N="BeginY" V="0"/>
      <Cell N="EndX" V="1"/>
      <Cell N="EndY" V="1"/>
      <Cell N="ObjType" V="2"/>
      <Cell N="GlueType" V="2"/>
      <Section N="Geometry" IX="0">
        <Cell N="NoFill" V="1"/>
        <Cell N="NoLine" V="0"/>
        <Row T="MoveTo" IX="1"><Cell N="X" V="0"/><Cell N="Y" V="0"/></Row>
        <Row T="LineTo" IX="2"><Cell N="X" V="1"/><Cell N="Y" V="1"/></Row>
      </Section>
    </Shape>
  </Shapes>
</MasterContents>`;
}

function windowsXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Windows xmlns="http://schemas.microsoft.com/office/visio/2012/main" xml:space="preserve">
  <Window ID="0" WindowType="Drawing" WindowState="1073741824" ViewCenterX="0" ViewCenterY="0" ViewScale="1"/>
</Windows>`;
}

function page1RelsXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.microsoft.com/visio/2010/relationships/master" Target="../masters/master1.xml"/>
</Relationships>`;
}

function coreXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties"/>`;
}

function appXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>mmd2vsdx</Application></Properties>`;
}

function customXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/custom-properties"/>`;
}
